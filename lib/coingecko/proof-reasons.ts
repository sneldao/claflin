export type CoingeckoProofReasonCode =
  | 'unknown-instrument'
  | 'no-coingecko-mapping'
  | 'coin-unavailable'
  | 'mint-mismatch'
  | 'token-price-unavailable'
  | 'rwa-price-unavailable'
  | 'venue-pool-unavailable'
  | 'coin-history-unavailable'
  | 'rwa-history-unavailable'
  | 'venue-history-unavailable'
  | 'insufficient-history'
  | 'key-required'
  | 'provider-unavailable';

const REASON_SENTENCES: Record<CoingeckoProofReasonCode, string> = {
  'unknown-instrument': 'That instrument is outside Jesse’s verified xStock catalog.',
  'no-coingecko-mapping': 'This instrument has no verified CoinGecko mapping yet.',
  'coin-unavailable': 'CoinGecko could not provide the xStock coin reading.',
  'mint-mismatch': 'CoinGecko’s Solana contract does not match the catalog mint — nothing is shown.',
  'token-price-unavailable': 'CoinGecko reported no token USD price.',
  'rwa-price-unavailable': 'CoinGecko reported no RWA tokenized price (Analyst key required).',
  'venue-pool-unavailable': 'CoinGecko reported no Solana pool for this mint (Analyst key required).',
  'coin-history-unavailable': 'CoinGecko could not provide the xStock token aggregate history.',
  'rwa-history-unavailable': 'CoinGecko could not provide the RWA tokenized aggregate history (Analyst key required).',
  'venue-history-unavailable': 'CoinGecko could not provide Solana pool price history for this mint (Analyst key required).',
  'insufficient-history': 'The CoinGecko histories did not overlap closely enough to compare over time.',
  'key-required': 'The Analyst key is not set on the server, so keyed CoinGecko legs stay unavailable.',
  'provider-unavailable': 'A CoinGecko endpoint could not be reached.',
};

export function coingeckoProofReasonSentence(code: string): string {
  return REASON_SENTENCES[code as CoingeckoProofReasonCode]
    ?? 'CoinGecko evidence is unavailable right now.';
}
