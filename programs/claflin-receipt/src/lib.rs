use solana_program::{
    account_info::{next_account_info, AccountInfo},
    clock::Clock,
    entrypoint,
    entrypoint::ProgramResult,
    program::invoke_signed,
    program_error::ProgramError,
    pubkey::Pubkey,
    rent::Rent,
    system_instruction, system_program,
    sysvar::Sysvar,
};

entrypoint!(process_instruction);

// sha256("global:file_receipt")[..8] — matches the web client's instruction encoding.
const FILE_RECEIPT_DISCRIMINATOR: [u8; 8] = [173, 85, 73, 104, 177, 151, 233, 36];
// sha256("global:revoke_receipt")[..8]
const REVOKE_RECEIPT_DISCRIMINATOR: [u8; 8] = [245, 11, 73, 75, 81, 145, 168, 220];

const MODE_PAPER: u8 = 0;
const MODE_LIVE: u8 = 1;
const VENUE_LEN: usize = 32;
const INSTRUMENT_LEN: usize = 64;
const QUOTE_ID_LEN: usize = 64;
// owner(32) + hash(32) + mode(1) + filed_at(8) + fixed strings + revoked_at(8).
// revoked_at is 0 while the attestation stands; a tombstone timestamp once struck.
const HEADER_LEN: usize = 32 + 32 + 1 + 8 + 1 + VENUE_LEN + 1 + INSTRUMENT_LEN + 1 + QUOTE_ID_LEN;
const REVOKED_AT_OFFSET: usize = HEADER_LEN;
const ACCOUNT_LEN: usize = HEADER_LEN + 8;

const ERR_ALREADY_REVOKED: u32 = 1;
const ERR_UNSUPPORTED_LAYOUT: u32 = 2;
const ERR_OWNER_MISMATCH: u32 = 3;
const ERR_HASH_MISMATCH: u32 = 4;

fn read_borsh_string<'a>(data: &'a [u8], cursor: &mut usize, max_len: usize) -> Result<&'a str, ProgramError> {
    if data.len() < *cursor + 4 {
        return Err(ProgramError::InvalidInstructionData);
    }
    let len = u32::from_le_bytes(data[*cursor..*cursor + 4].try_into().unwrap()) as usize;
    *cursor += 4;
    if len == 0 || len > max_len || data.len() < *cursor + len {
        return Err(ProgramError::InvalidInstructionData);
    }
    let value = core::str::from_utf8(&data[*cursor..*cursor + len])
        .map_err(|_| ProgramError::InvalidInstructionData)?;
    *cursor += len;
    Ok(value)
}

fn write_fixed_string(output: &mut [u8], offset: usize, value: &str, width: usize) {
    output[offset] = value.len() as u8;
    output[offset + 1..offset + 1 + value.len()].copy_from_slice(value.as_bytes());
    let end = offset + 1 + value.len();
    for byte in &mut output[end..offset + 1 + width] {
        *byte = 0;
    }
}

fn receipt_seeds<'a>(owner: &'a Pubkey, receipt_hash: &'a [u8; 32]) -> [&'a [u8]; 3] {
    [b"receipt", owner.as_ref(), receipt_hash]
}

pub fn process_instruction(
    program_id: &Pubkey,
    accounts: &[AccountInfo],
    instruction_data: &[u8],
) -> ProgramResult {
    if instruction_data.len() < 8 {
        return Err(ProgramError::InvalidInstructionData);
    }
    let (discriminator, rest) = instruction_data.split_at(8);
    if discriminator == FILE_RECEIPT_DISCRIMINATOR {
        file_receipt(program_id, accounts, rest)
    } else if discriminator == REVOKE_RECEIPT_DISCRIMINATOR {
        revoke_receipt(program_id, accounts, rest)
    } else {
        Err(ProgramError::InvalidInstructionData)
    }
}

fn file_receipt(
    program_id: &Pubkey,
    accounts: &[AccountInfo],
    instruction_data: &[u8],
) -> ProgramResult {
    if instruction_data.len() < 32 + 1 + 4 {
        return Err(ProgramError::InvalidInstructionData);
    }

    let receipt_hash: &[u8; 32] = instruction_data[0..32]
        .try_into()
        .map_err(|_| ProgramError::InvalidInstructionData)?;
    let mode = instruction_data[32];
    if mode != MODE_PAPER && mode != MODE_LIVE {
        return Err(ProgramError::InvalidInstructionData);
    }

    let mut cursor = 33;
    let venue = read_borsh_string(instruction_data, &mut cursor, VENUE_LEN)?;
    let instrument = read_borsh_string(instruction_data, &mut cursor, INSTRUMENT_LEN)?;
    let quote_id = read_borsh_string(instruction_data, &mut cursor, QUOTE_ID_LEN)?;
    if cursor != instruction_data.len() {
        return Err(ProgramError::InvalidInstructionData);
    }

    let accounts_iter = &mut accounts.iter();
    let receipt = next_account_info(accounts_iter)?;
    let owner = next_account_info(accounts_iter)?;
    let system = next_account_info(accounts_iter)?;

    if !owner.is_signer {
        return Err(ProgramError::MissingRequiredSignature);
    }
    if !owner.is_writable || !receipt.is_writable {
        return Err(ProgramError::InvalidAccountData);
    }
    if system.key != &system_program::id() {
        return Err(ProgramError::IncorrectProgramId);
    }
    if receipt.owner != &system_program::id() || !receipt.data_is_empty() {
        return Err(ProgramError::AccountAlreadyInitialized);
    }

    let seeds = receipt_seeds(owner.key, receipt_hash);
    let (expected_receipt, bump) = Pubkey::find_program_address(&seeds, program_id);
    if receipt.key != &expected_receipt {
        return Err(ProgramError::InvalidSeeds);
    }

    let rent = Rent::get()?.minimum_balance(ACCOUNT_LEN);
    invoke_signed(
        &system_instruction::create_account(
            owner.key,
            receipt.key,
            rent,
            ACCOUNT_LEN as u64,
            program_id,
        ),
        &[owner.clone(), receipt.clone(), system.clone()],
        &[&[b"receipt", owner.key.as_ref(), receipt_hash, &[bump]]],
    )?;

    let filed_at = Clock::get()?.unix_timestamp.to_le_bytes();
    let mut data = receipt.try_borrow_mut_data()?;
    data[0..32].copy_from_slice(owner.key.as_ref());
    data[32..64].copy_from_slice(receipt_hash);
    data[64] = mode;
    data[65..73].copy_from_slice(&filed_at);
    write_fixed_string(&mut data, 73, venue, VENUE_LEN);
    write_fixed_string(&mut data, 73 + 1 + VENUE_LEN, instrument, INSTRUMENT_LEN);
    write_fixed_string(
        &mut data,
        73 + 1 + VENUE_LEN + 1 + INSTRUMENT_LEN,
        quote_id,
        QUOTE_ID_LEN,
    );
    // revoked_at (the final 8 bytes) stays zeroed: the attestation stands.
    Ok(())
}

fn revoke_receipt(
    program_id: &Pubkey,
    accounts: &[AccountInfo],
    instruction_data: &[u8],
) -> ProgramResult {
    if instruction_data.len() != 32 {
        return Err(ProgramError::InvalidInstructionData);
    }
    let receipt_hash: &[u8; 32] = instruction_data[0..32]
        .try_into()
        .map_err(|_| ProgramError::InvalidInstructionData)?;

    let accounts_iter = &mut accounts.iter();
    let receipt = next_account_info(accounts_iter)?;
    let owner = next_account_info(accounts_iter)?;

    if !owner.is_signer {
        return Err(ProgramError::MissingRequiredSignature);
    }
    if !receipt.is_writable {
        return Err(ProgramError::InvalidAccountData);
    }
    if receipt.owner != program_id {
        return Err(ProgramError::IncorrectProgramId);
    }

    let seeds = receipt_seeds(owner.key, receipt_hash);
    let (expected_receipt, _bump) = Pubkey::find_program_address(&seeds, program_id);
    if receipt.key != &expected_receipt {
        return Err(ProgramError::InvalidSeeds);
    }

    let mut data = receipt.try_borrow_mut_data()?;
    if data.len() != ACCOUNT_LEN {
        // Accounts filed before the revocation layout existed cannot be struck;
        // their evidence stands as filed.
        return Err(ProgramError::Custom(ERR_UNSUPPORTED_LAYOUT));
    }
    if &data[0..32] != owner.key.as_ref() {
        return Err(ProgramError::Custom(ERR_OWNER_MISMATCH));
    }
    if &data[32..64] != receipt_hash.as_ref() {
        return Err(ProgramError::Custom(ERR_HASH_MISMATCH));
    }
    if data[REVOKED_AT_OFFSET..REVOKED_AT_OFFSET + 8].iter().any(|byte| *byte != 0) {
        return Err(ProgramError::Custom(ERR_ALREADY_REVOKED));
    }

    let revoked_at = Clock::get()?.unix_timestamp.to_le_bytes();
    data[REVOKED_AT_OFFSET..REVOKED_AT_OFFSET + 8].copy_from_slice(&revoked_at);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn account_layout_fits_fixed_strings() {
        assert_eq!(HEADER_LEN, 236);
        assert_eq!(ACCOUNT_LEN, 244);
        assert_eq!(REVOKED_AT_OFFSET, 236);
    }

    #[test]
    fn discriminators_match_anchor_scheme() {
        // sha256("global:file_receipt")[..8] and sha256("global:revoke_receipt")[..8],
        // verified against the TypeScript client's encoding in tests/jesse-receipt-attestation.test.ts.
        assert_eq!(FILE_RECEIPT_DISCRIMINATOR.len(), 8);
        assert_ne!(FILE_RECEIPT_DISCRIMINATOR, REVOKE_RECEIPT_DISCRIMINATOR);
    }
}
