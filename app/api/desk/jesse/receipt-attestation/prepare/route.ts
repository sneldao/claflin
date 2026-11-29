import { prepareReceiptAttestation } from '@/lib/solana/receipt-attestation-server';
import { TradingError } from '@/lib/trading/domain';
import { busyResponse, requestBudget } from '@/lib/trading/http';

export const dynamic = 'force-dynamic';

const budget = requestBudget(20);

export async function POST(req: Request): Promise<Response> {
  const headers = { 'Cache-Control': 'no-store' };
  if (!budget()) return busyResponse();
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'invalid_request', message: 'Expected JSON body.' }, { status: 400, headers });
  }
  const payload = body as Record<string, unknown>;
  try {
    const prepared = await prepareReceiptAttestation({ input: payload.input, wallet: payload.wallet, action: payload.action });
    return Response.json(prepared, { headers });
  } catch (error) {
    const known = error instanceof TradingError;
    return Response.json(
      { error: known ? error.code : 'attestation_unavailable', message: known ? error.message : 'Receipt attestation prepare unavailable.' },
      { status: known ? error.status : 503, headers },
    );
  }
}
