import { readCoingeckoSpreadHistory, COINGECKO_SPREAD_HISTORY_DISCLAIMER } from '@/lib/coingecko/jesse-spread-history';
import { isSolanaInstrumentId } from '@/lib/solana/contracts';
import { busyResponse, requestBudget } from '@/lib/trading/http';

export const dynamic = 'force-dynamic';

const budget = requestBudget(20);

/**
 * GET /api/desk/jesse/coingecko-spread-history?instrumentId=sol:<mint>
 *
 * Twenty-four hours of CoinGecko token/RWA/Solana-pool spread evidence on
 * fixed 15-minute anchors. `partial` and `unavailable` are data, not errors:
 * 200 with counts and reason codes, never interpolated or synthetic numbers.
 */
export async function GET(req: Request): Promise<Response> {
  const headers = { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=900' };
  const noStore = { 'Cache-Control': 'no-store' };
  if (!budget()) return busyResponse();
  const instrumentId = new URL(req.url).searchParams.get('instrumentId');
  if (!instrumentId || !isSolanaInstrumentId(instrumentId)) {
    return Response.json(
      {
        version: 1,
        source: 'coingecko-spread-history',
        status: 'unavailable',
        reasonCodes: ['unknown-instrument'],
        disclaimer: COINGECKO_SPREAD_HISTORY_DISCLAIMER,
      },
      { status: 400, headers: noStore },
    );
  }
  const history = await readCoingeckoSpreadHistory({ instrumentId });
  return Response.json(history, { headers });
}
