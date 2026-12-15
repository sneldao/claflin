import { readCoingeckoUsage } from '@/lib/coingecko/client';

export const dynamic = 'force-dynamic';

/**
 * GET /api/desk/jesse/coingecko-usage
 *
 * Monthly call-credit meter for the server CoinGecko key (GET /key):
 * plan, per-minute rate limit, calls used and remaining. `unavailable` is
 * data — 200 with a reason — never a 5xx, and the key is never returned.
 */
export async function GET(): Promise<Response> {
  const usage = await readCoingeckoUsage();
  return Response.json(usage, {
    headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
  });
}
