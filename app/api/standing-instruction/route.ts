import { Interface } from 'ethers';
import { requestBudget } from '@/lib/trading/http';
import type { LiveMandateState, StandingLiveResponse } from '@/lib/proof/standing-live-types';

export const dynamic = 'force-dynamic';

/**
 * Read-only proof telemetry for the testnet standing-instruction spike. This
 * endpoint never signs or sends a transaction; it only performs eth_call and
 * net_version reads against public testnet RPCs. Every failure is reported as
 * unavailable rather than smoothed into a green state.
 */

const BASE_RPC = process.env.STANDING_BASE_RPC ?? 'https://sepolia.base.org';
const LASNA_RPC = process.env.STANDING_LASNA_RPC ?? 'https://lasna-rpc.rnk.dev/';
const TOKEN = '0xA17d768c576f13c2072c393EED1B7238aa8d5d71';
const LASNA_SYSTEM = '0x8888888888888888888888888888888888888888';
const BASE_PROXY = '0x476F44b11F5C942c58f4c8E3d0300E5710743585';
const TIMEOUT_MS = 6500;

const budget = requestBudget(90);

const reactiveInterface = new Interface([
  'function armed() view returns (bool)',
  'function fired() view returns (bool)',
  'function recipient() view returns (address)',
  'function floorPrice() view returns (uint256)',
  'function maxExitAmount() view returns (uint256)',
  'function staleAfterSeconds() view returns (uint256)',
  'function lastVenuePrice() view returns (uint256)',
  'function lastFeedPrice() view returns (uint256)',
  'function lastVenueArrival() view returns (uint256)',
  'function observedStaleness() view returns (uint256)',
  'function lastReason() view returns (uint256)',
]);

const vaultInterface = new Interface([
  'function revoked() view returns (bool)',
  'function exitCount() view returns (uint256)',
  'function lastExitAt() view returns (uint256)',
  'function lastExitPrice() view returns (uint256)',
  'function maxExitAmount() view returns (uint256)',
  'function expiry() view returns (uint256)',
  'function beneficiary() view returns (address)',
]);

const tokenInterface = new Interface(['function balanceOf(address) view returns (uint256)']);
const reserveInterface = new Interface([
  'function reserves(address) view returns (uint256)',
  'function debt(address) view returns (uint256)',
]);

interface JsonRpcError { code?: number; message?: string }

async function rpc<T>(url: string, method: string, params: unknown[]): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`rpc_http_${response.status}`);
  const body = await response.json() as { result?: T; error?: JsonRpcError };
  if (body.error) throw new Error(body.error.message ?? 'rpc_error');
  if (body.result === undefined) throw new Error('rpc_empty');
  return body.result;
}

async function rpcBatch(url: string, calls: { method: string; params: unknown[] }[]): Promise<(string | null)[]> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(calls.map((call, index) => ({ jsonrpc: '2.0', id: index + 1, method: call.method, params: call.params }))),
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`rpc_http_${response.status}`);
  const body = await response.json() as Array<{ id?: number; result?: string; error?: JsonRpcError }> | { id?: number; result?: string; error?: JsonRpcError };
  const items = Array.isArray(body) ? body : [body];
  return calls.map((_, index) => {
    const item = items.find(entry => entry.id === index + 1);
    return item && !item.error && typeof item.result === 'string' ? item.result : null;
  });
}

function display(value: unknown): string | number | boolean | null {
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value;
  return null;
}

async function readGetters(
  rpcUrl: string,
  address: string,
  iface: Interface,
  names: string[],
  errors: string[],
): Promise<Record<string, string | number | boolean | null>> {
  let raws: (string | null)[];
  try {
    raws = await rpcBatch(rpcUrl, names.map(name => ({
      method: 'eth_call',
      params: [{ to: address, data: iface.encodeFunctionData(name) }, 'latest'],
    })));
  } catch {
    /* Some public endpoints accept eth_call but reject JSON-RPC batches. */
    raws = await Promise.all(names.map(async name => {
      try {
        return await rpc<string>(rpcUrl, 'eth_call', [{ to: address, data: iface.encodeFunctionData(name) }, 'latest']);
      } catch {
        return null;
      }
    }));
  }

  const entries = names.map((name, index) => {
    const raw = raws[index];
    if (!raw) {
      errors.push(`${name} unavailable`);
      return [name, null] as const;
    }
    try {
      const decoded = iface.decodeFunctionResult(name, raw);
      return [name, display(decoded[0])] as const;
    } catch {
      errors.push(`${name} unavailable`);
      return [name, null] as const;
    }
  });
  return Object.fromEntries(entries);
}

async function chainIdHexToNumber(rpcUrl: string): Promise<number> {
  const hex = await rpc<string>(rpcUrl, 'eth_chainId', []);
  return Number.parseInt(hex, 16);
}

async function readReserve(rpcUrl: string, reserveContract: string, subject: string, method: 'reserves' | 'debt'): Promise<string | null> {
  try {
    const data = reserveInterface.encodeFunctionData(method, [subject]);
    const raw = await rpc<string>(rpcUrl, 'eth_call', [{ to: reserveContract, data }, 'latest']);
    const decoded = reserveInterface.decodeFunctionResult(method, raw);
    return (decoded[0] as bigint).toString();
  } catch {
    return null;
  }
}

async function readMandate(
  id: LiveMandateState['id'],
  title: string,
  reactiveAddress: string,
  vaultAddress: string,
): Promise<LiveMandateState> {
  const errors: string[] = [];
  const [reactive, vault] = await Promise.all([
    readGetters(LASNA_RPC, reactiveAddress, reactiveInterface, [
      'armed', 'fired', 'recipient', 'floorPrice', 'maxExitAmount', 'staleAfterSeconds',
      'lastVenuePrice', 'lastFeedPrice', 'lastVenueArrival', 'observedStaleness', 'lastReason',
    ], errors),
    readGetters(BASE_RPC, vaultAddress, vaultInterface, [
      'revoked', 'exitCount', 'lastExitAt', 'lastExitPrice', 'maxExitAmount', 'expiry', 'beneficiary',
    ], errors),
  ]);

  try {
    const data = tokenInterface.encodeFunctionData('balanceOf', [vaultAddress]);
    const raw = await rpc<string>(BASE_RPC, 'eth_call', [{ to: TOKEN, data }, 'latest']);
    const decoded = tokenInterface.decodeFunctionResult('balanceOf', raw);
    vault.vaultTokenBalance = display(decoded[0]);
  } catch {
    errors.push('vaultTokenBalance unavailable');
    vault.vaultTokenBalance = null;
  }

  const [reactiveReserveWei, reactiveDebtWei, vaultReserveWei, vaultDebtWei] = await Promise.all([
    readReserve(LASNA_RPC, LASNA_SYSTEM, reactiveAddress, 'reserves'),
    readReserve(LASNA_RPC, LASNA_SYSTEM, reactiveAddress, 'debt'),
    readReserve(BASE_RPC, BASE_PROXY, vaultAddress, 'reserves'),
    readReserve(BASE_RPC, BASE_PROXY, vaultAddress, 'debt'),
  ]);

  return {
    id,
    title,
    reactiveAddress,
    vaultAddress,
    reactive,
    vault,
    economics: { reactiveReserveWei, reactiveDebtWei, vaultReserveWei, vaultDebtWei },
    errors,
  };
}

function reachable(result: PromiseSettledResult<number>, expected: number): boolean {
  return result.status === 'fulfilled' && result.value === expected;
}

export async function GET(): Promise<Response> {
  const headers = { 'Cache-Control': 'no-store' };
  if (!budget()) {
    return Response.json({ error: 'busy' }, { status: 429, headers: { ...headers, 'Retry-After': '10' } });
  }

  const [baseChain, lasnaChain, threshold, stale] = await Promise.all([
    chainIdHexToNumber(BASE_RPC).catch(() => null),
    chainIdHexToNumber(LASNA_RPC).catch(() => null),
    readMandate('threshold', 'Threshold mandate', '0x0b7EdB1054217959551247D62b84636154eB6282', '0xDa883f99D8085152117f4e05F19C823c6C932152'),
    readMandate('stale-feed', 'Feed-silence mandate', '0x05C004366fc15a7D258D5d98c27cef2ea1F77c3D', '0x35F5af85D1A6a457e280fF231c0a7535a8d84B40'),
  ]);

  const body: StandingLiveResponse = {
    ok: true,
    generatedAt: Math.floor(Date.now() / 1000),
    networks: {
      baseSepolia: { chainId: 84532, rpc: 'public testnet RPC', reachable: baseChain === 84532 },
      lasna: { chainId: 5318007, rpc: 'public testnet RPC', reachable: lasnaChain === 5318007 },
    },
    mandates: [threshold, stale],
  };

  return Response.json(body, { headers });
}
