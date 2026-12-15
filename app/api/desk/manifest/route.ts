import { NextResponse } from 'next/server';
import { getReceiptAttestationNetwork, getReceiptAttestationProgramId } from '@/lib/solana/receipt-attestation-shared';

export const dynamic = 'force-dynamic';

/**
 * GET /api/desk/manifest
 *
 * The machine-readable surface of the desk, for agents and integrations.
 * Everything here is JSON over HTTPS; no page scraping is needed to use
 * Claflin. Claflin is a non-US product by design: it does not enable trading
 * for US users (see the Stocks Maxxing FAQ exclusion).
 *
 * Auth model: read endpoints and the session/token mints work anonymously
 * under per-IP budgets; `Authorization: Bearer <privy token>` additionally
 * binds transcripts to an account. CORS allows server-to-server callers
 * (no Origin header → `*`).
 */
const manifest = {
  product: 'Claflin',
  tagline: 'The office above the pit — a private desk for Coinbase Tokenized Stocks on Base, by voice.',
  jurisdiction: 'non-US by design; no US-user trading',
  docs: '/llms.txt',
  endpoints: {
    'GET /api/stocks/marks': 'The tape: tokenized stock marks on Base (AAPLc, NVDAc, METAc, GOOGLc, …) with venue prices.',
    'GET /api/stocks/quote?instrumentId=&side=buy|sell&amount=&unit=USDC': 'Read-only estimate from the Aerodrome venue. Buy amounts are USDC spend; sell amounts are token quantities. Never executes.',
    'POST /api/paper': 'File a paper (simulated) trade record. JSON body; nothing moves onchain.',
    'POST /api/hetty/session': 'Mint ElevenLabs ConvAI session credentials for the Hetty agent. `?transport=webrtc` returns `{ conversationToken }` for a WebRTC session (agent audio is then reachable as a LiveKit track); the default returns `{ signedUrl }` for WebSocket. Anonymous budgets apply.',
    'POST /api/hetty/livekit-token': 'Mint a short-lived LiveKit JWT. `{ role: "host" }` opens a fresh room `{ url, token, room }`; `{ role: "observer", room }` joins subscribe-only. The room name is the broadcast link.',
    'GET /api/hetty/presence': 'Live broadcast state: `{ state: "live" | "closed" | "unknown", rooms?, audience? }`.',
    'POST /api/hetty/transcript': 'Store a call transcript. Requires `Authorization: Bearer <token>`.',
    'POST /api/desk/share-card': 'Render a shareable 1:1 card for a filed paper record (fal, server-side). Body { symbol, side, input, output, recordedAt, recordId } → { imageUrl }. Rate-limited; 503 when FAL_KEY is unset.',
    'POST /api/desk/jesse/receipt-attestation/prepare': 'Build an unsigned Solana receipt-attestation transaction for a canonical Jesse paper-receipt payload on the configured cluster (SOLANA_RECEIPT_NETWORK). The connected wallet still signs; the server never sees keys.',
    'POST /api/desk/jesse/receipt-attestation/submit': 'Verify that the signed transaction matches the reviewed receipt payload, then relay it to the configured Solana cluster and return the signature/PDA.',
    'GET /api/desk/jesse/coingecko-proof?instrumentId=sol:<mint>': 'CoinGecko token-vs-RWA proof for one allowlisted xStock: coin aggregate (Solana mint verified), RWA tokenized aggregate, and the top Solana pool. Attribution: Data by CoinGecko API.',
    'GET /api/desk/jesse/coingecko-spread-history?instrumentId=sol:<mint>': 'Twenty-four hours of CoinGecko token/RWA/Solana-pool spread evidence on fixed 15-minute anchors. Missing prints stay null; partial and unavailable include counts and reason codes. Attribution: Data by CoinGecko API.',
    'GET /api/desk/jesse/coingecko-usage': 'Monthly CoinGecko API call-credit meter (GET /key): plan, rate limit, calls used/remaining, warning level. Server-only key, never exposed.',
    'GET /api/desk/manifest': 'This document.',
  },
  broadcastWire: {
    transport: 'LiveKit data channel, reliable, topic "hetty-desk"',
    contract: '{ v: 1, … } — see lib/hetty/broadcast-state.ts',
    note: 'Observers join with the observer token and subscribe to the host-published "hetty-voice" audio track plus this data channel. The agent\'s own room is never exposed.',
  },
  solanaReceiptAttestation: {
    programId: getReceiptAttestationProgramId(),
    network: getReceiptAttestationNetwork(),
    source: 'programs/claflin-receipt/src/lib.rs',
    framework: 'vanilla Rust solana-program',
    boundary: 'Evidence only: files owner-signed paper receipt hashes and metadata, and lets the owner strike a receipt with a tombstone timestamp (the filing and the strike both remain on-chain). It does not custody funds, route orders, or execute trades.',
  },
  agentVoice: {
    how: 'POST /api/hetty/session?transport=webrtc → drive the conversation with @elevenlabs/client (conversationToken, connectionType "webrtc"), or embed the signedUrl over WebSocket.',
    limits: 'per-IP and instance budgets; tokens are short-lived',
  },
};

export async function GET(): Promise<Response> {
  return NextResponse.json(manifest, {
    headers: { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' },
  });
}
