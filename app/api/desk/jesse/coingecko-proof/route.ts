import { readCoingeckoProof } from '@/lib/coingecko/jesse-proof';
import { COINGECKO_PROOF_DISCLAIMER } from '@/lib/coingecko/jesse-proof';
import { isSolanaInstrumentId } from '@/lib/solana/contracts';
import { busyResponse, requestBudget } from '@/lib/trading/http';

export const dynamic = 'force-dynamic';

const budget = requestBudget(40);

/**
 * GET /api/desk/jesse/coingecko-proof?instrumentId=sol:<mint>
 *
 * CoinGecko token-vs-RWA evidence for one allowlisted xStock: the coin
 * aggregate (with Solana mint verification), the RWA tokenized aggregate,
 * and the top Solana liquidity pool. `unavailable` is data, not an error —
 * 200 with reason codes, never a synthetic number. Without the server
 * Analyst key the keyed legs report `key-required` while the keyless coin
 * leg still answers.
 */
export async function GET(req: Request): Promise<Response> {
  // Shared edge cache collapses every viewer onto ~1 origin proof per
  // instrument per minute; stale-while-revalidate covers the rebuild.
  const headers = { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' };
  const noStore = { 'Cache-Control': 'no-store' };
  if (!budget()) return busyResponse();
  const instrumentId = new URL(req.url).searchParams.get('instrumentId');
  if (!instrumentId || !isSolanaInstrumentId(instrumentId)) {
    return Response.json(
      {
        version: 1,
        source: 'coingecko-proof',
        status: 'unavailable',
        reasonCodes: ['unknown-instrument'],
        disclaimer: COINGECKO_PROOF_DISCLAIMER,
      },
      { status: 400, headers: noStore },
    );
  }
  const proof = await readCoingeckoProof({ instrumentId });
  return Response.json(proof, { headers });
}
