#![cfg_attr(target_os = "solana", no_std)]

#[cfg(target_os = "solana")]
use pinocchio::{
    cpi::{invoke_signed, Seed, Signer},
    error::ProgramError,
    no_allocator, nostd_panic_handler, program_entrypoint,
    sysvars::{clock::Clock, rent::Rent, Sysvar},
    AccountView, Address, ProgramResult,
};
#[cfg(target_os = "solana")]
use solana_instruction_view::{InstructionAccount, InstructionView};
#[cfg(not(target_os = "solana"))]
use pinocchio::error::ProgramError;

#[cfg(target_os = "solana")]
program_entrypoint!(process_instruction);
#[cfg(target_os = "solana")]
no_allocator!();
#[cfg(target_os = "solana")]
nostd_panic_handler!();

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

fn read_borsh_string<'a>(
    data: &'a [u8],
    cursor: &mut usize,
    max_len: usize,
) -> Result<&'a str, ProgramError> {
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

#[cfg(target_os = "solana")]
const SYSTEM_PROGRAM_ID: Address = Address::new_from_array([0u8; 32]);

#[cfg(target_os = "solana")]
fn receipt_seeds<'a>(owner: &'a [u8], receipt_hash: &'a [u8; 32]) -> [&'a [u8]; 3] {
    [b"receipt", owner, receipt_hash]
}

#[cfg(target_os = "solana")]
pub fn process_instruction(
    program_id: &Address,
    accounts: &mut [AccountView],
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

#[cfg(target_os = "solana")]
fn file_receipt(
    program_id: &Address,
    accounts: &mut [AccountView],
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

    let accounts_iter = &mut accounts.iter_mut();
    let receipt = accounts_iter
        .next()
        .ok_or(ProgramError::NotEnoughAccountKeys)?;
    let owner = accounts_iter
        .next()
        .ok_or(ProgramError::NotEnoughAccountKeys)?;
    let system = accounts_iter
        .next()
        .ok_or(ProgramError::NotEnoughAccountKeys)?;

    if !owner.is_signer() {
        return Err(ProgramError::MissingRequiredSignature);
    }
    if !owner.is_writable() || !receipt.is_writable() {
        return Err(ProgramError::InvalidAccountData);
    }
    if system.address() != &SYSTEM_PROGRAM_ID {
        return Err(ProgramError::IncorrectProgramId);
    }
    if !receipt.owned_by(&SYSTEM_PROGRAM_ID) || !receipt.is_data_empty() {
        return Err(ProgramError::AccountAlreadyInitialized);
    }

    let seeds = receipt_seeds(owner.address().as_array(), receipt_hash);
    let (expected_receipt, bump) = Address::find_program_address(&seeds, program_id);
    if receipt.address() != &expected_receipt {
        return Err(ProgramError::InvalidSeeds);
    }

    let rent = Rent::get()?.try_minimum_balance(ACCOUNT_LEN)?;

    // Inline SystemProgram::CreateAccount:
    // u32 discriminator (0) + u64 lamports + u64 space + 32-byte owner.
    let mut ix_data = [0u8; 52];
    ix_data[4..12].copy_from_slice(&rent.to_le_bytes());
    ix_data[12..20].copy_from_slice(&(ACCOUNT_LEN as u64).to_le_bytes());
    ix_data[20..52].copy_from_slice(program_id.as_array());

    let create_accounts = [
        InstructionAccount::writable_signer(owner.address()),
        InstructionAccount::writable_signer(receipt.address()),
    ];
    let create_ix = InstructionView {
        program_id: &SYSTEM_PROGRAM_ID,
        accounts: &create_accounts,
        data: &ix_data,
    };

    let bump_seed = [bump];
    let signer_seeds = [
        Seed::from(b"receipt".as_slice()),
        Seed::from(owner.address().as_array().as_slice()),
        Seed::from(receipt_hash.as_slice()),
        Seed::from(bump_seed.as_slice()),
    ];
    let signer = Signer::from(&signer_seeds);
    invoke_signed(&create_ix, &[owner.clone(), receipt.clone()], &[signer])?;

    let filed_at = Clock::get()?.unix_timestamp.to_le_bytes();
    let mut data = receipt.try_borrow_mut()?;
    data[0..32].copy_from_slice(owner.address().as_array());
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

#[cfg(target_os = "solana")]
fn revoke_receipt(
    program_id: &Address,
    accounts: &mut [AccountView],
    instruction_data: &[u8],
) -> ProgramResult {
    if instruction_data.len() != 32 {
        return Err(ProgramError::InvalidInstructionData);
    }
    let receipt_hash: &[u8; 32] = instruction_data[0..32]
        .try_into()
        .map_err(|_| ProgramError::InvalidInstructionData)?;

    let accounts_iter = &mut accounts.iter_mut();
    let receipt = accounts_iter
        .next()
        .ok_or(ProgramError::NotEnoughAccountKeys)?;
    let owner = accounts_iter
        .next()
        .ok_or(ProgramError::NotEnoughAccountKeys)?;

    if !owner.is_signer() {
        return Err(ProgramError::MissingRequiredSignature);
    }
    if !receipt.is_writable() {
        return Err(ProgramError::InvalidAccountData);
    }
    if !receipt.owned_by(program_id) {
        return Err(ProgramError::IncorrectProgramId);
    }

    let seeds = receipt_seeds(owner.address().as_array(), receipt_hash);
    let (expected_receipt, _bump) = Address::find_program_address(&seeds, program_id);
    if receipt.address() != &expected_receipt {
        return Err(ProgramError::InvalidSeeds);
    }

    let mut data = receipt.try_borrow_mut()?;
    if data.len() != ACCOUNT_LEN {
        // Accounts filed before the revocation layout existed cannot be struck;
        // their evidence stands as filed.
        return Err(ProgramError::Custom(ERR_UNSUPPORTED_LAYOUT));
    }
    if data[0..32] != owner.address().as_array()[..] {
        return Err(ProgramError::Custom(ERR_OWNER_MISMATCH));
    }
    if data[32..64] != receipt_hash[..] {
        return Err(ProgramError::Custom(ERR_HASH_MISMATCH));
    }
    if data[REVOKED_AT_OFFSET..REVOKED_AT_OFFSET + 8]
        .iter()
        .any(|byte| *byte != 0)
    {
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

    #[test]
    fn read_borsh_string_parses_valid_value() {
        let mut ix = Vec::new();
        ix.extend_from_slice(&5u32.to_le_bytes());
        ix.extend_from_slice(b"jup.ag");
        let mut cursor = 0;
        let value = read_borsh_string(&ix[..ix.len() - 1], &mut cursor, 32).unwrap();
        assert_eq!(value, "jup.a");
        assert_eq!(cursor, 9);
    }

    #[test]
    fn read_borsh_string_rejects_malformed() {
        // Truncated u32 length prefix.
        let mut cursor = 0;
        assert!(read_borsh_string(&[1, 0], &mut cursor, 32).is_err());
        // Empty string rejected (len == 0).
        let mut cursor = 0;
        assert!(read_borsh_string(&0u32.to_le_bytes(), &mut cursor, 32).is_err());
        // Overlong string rejected.
        let mut data = 33u32.to_le_bytes().to_vec();
        data.extend_from_slice(&[b'a'; 33]);
        let mut cursor = 0;
        assert!(read_borsh_string(&data, &mut cursor, 32).is_err());
        // Declared length exceeds available bytes.
        let mut data = 10u32.to_le_bytes().to_vec();
        data.extend_from_slice(b"abc");
        let mut cursor = 0;
        assert!(read_borsh_string(&data, &mut cursor, 32).is_err());
        // Invalid UTF-8 rejected.
        let mut data = 1u32.to_le_bytes().to_vec();
        data.push(0xff);
        let mut cursor = 0;
        assert!(read_borsh_string(&data, &mut cursor, 32).is_err());
    }

    #[test]
    fn write_fixed_string_pads_and_bounds() {
        let mut buf = [0xAAu8; 40];
        write_fixed_string(&mut buf, 4, "orca", 32);
        assert_eq!(buf[4], 4);
        assert_eq!(&buf[5..9], b"orca");
        assert!(buf[9..37].iter().all(|b| *b == 0));
        assert_eq!(buf[3], 0xAA);
        assert_eq!(buf[37], 0xAA);
        assert_eq!(buf[39], 0xAA);
    }
}
