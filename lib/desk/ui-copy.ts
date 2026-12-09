/**
 * Single source of truth for the desk UI's repeated facts. Every surface used
 * to hand-roll its own prose for the same few truths — mode identity, market
 * provenance, evidence caveats — which read back to users as noise. Components
 * reference these strings instead; trimming verbosity becomes one edit here.
 */

export const MODE_LABELS = {
  paper: 'PAPER',
  live: 'LIVE',
} as const;

/** One line behind the stamp disclosure — not a second banner. */
export const MODE_HINTS = {
  jessePaper: 'Jupiter estimates · no funds move · kept in this browser.',
  jesseLive: 'Settles on Solana after you sign. Paper filing stays available.',
  hettyPaper: 'Real estimates · no funds move.',
  hettyLive: 'Real tokens move when you sign.',
} as const;

/** Compact market labels for the mode row — not a product brochure. */
export const MARKET_LABELS = {
  jesse: 'SOLANA',
  hetty: 'BASE',
} as const;

/** Said once at the line foot — not on every caption and tooltip. */
export const LINE_FOOT = 'Mic stays off until you ring. Only you can sign.';

export const RECEIVER_CUE_LEAD = 'Lift the receiver — or press';
export const RECEIVER_CUE_TAIL = '. Say or type.';

export const BLANK_SLIP_TITLE = {
  jesse: 'Jesse will write what you say.',
  hetty: 'Hetty will write what you say.',
} as const;

/** Rotating “try saying” lines under the idle ring button — the action
 *  shown, not explained. Cycled client-side; the first line is the SSR one. */
export const RING_EXAMPLES = {
  jesse: ['what’s on the tape?', 'compare NVIDIA xStock', 'price 50 USDC of TSLAx'],
  hetty: ['what’s moving on the tape?', 'explain the estimate before I decide'],
  tennie: ['what’s Apple trading at?', 'price 100 USDG of Tesla', 'what does the three-way tape say?'],
  halley: ['launch an NVIDIA tracker', 'quote it in AAPLx', 'draw the curve'],
} as const;

/** One action vocabulary for both desks' slips — same verbs, same order. */
export const SLIP_ACTIONS = {
  price: 'Price it',
  fresh: 'Fresh price',
  file: 'Save paper record',
  setAside: 'Set aside',
  compare: 'Compare markets',
} as const;

/** The Room blank slip's one-tap door — prices the ghost example as written. */
export const TRY_PAPER_QUOTE = 'Try a paper quote';

/** One caveat line for the whole evidence module — rendered once, not per source. */
export const EVIDENCE_DISCLAIMER =
  'Reference only — not an exchange print, not arbitrage.';

/**
 * The launch-desk explainer — the panel a caller meets the first time they
 * reach for the launch plate. Reviewed copy: what the room makes, what it
 * never is, and the way back to the tape desks if they meant to trade.
 */
export const LAUNCH_DESK_EXPLAINER = {
  kicker: 'THE LAUNCH DESK',
  title: 'This desk makes instruments; it does not trade them.',
  body: 'Name a tracker token, pick its quote (USDC or an xStock), anchor its opening to an equity’s mark, choose the curve, set graduation. The estimate is a projection, never an order; a filed launch is a paper record in this browser and never creates the token. When the desk offers it, a separate wallet-signed ceremony can create the real token — the slip says plainly whether that path is open. The token is a tracker — it is not stock ownership, and the house is not the issuer.',
  redirect: 'If you meant to buy a stock token, the tape desks are above.',
  enter: 'Enter the launch desk',
  dismiss: 'Not now',
  ask: 'What is this desk?',
  /* What the desk enables, as the sequence a launch actually takes —
     rendered as the plate's foot strip so the wide card explains itself
     without opening the explainer. */
  moves: [
    'Name a tracker token',
    'Anchor the opening to a live mark',
    'Set the curve and the graduation line',
    'Review the estimate — paper or wallet',
  ],
} as const;

/** The launch desk's turret presence — not another row on the tape roll, so
 *  it hangs below it as its own slip with its own verbs. */
export const LAUNCH_LINE = {
  kicker: `${LAUNCH_DESK_EXPLAINER.kicker} · MAKES INSTRUMENTS — DOES NOT TRADE THEM`,
  ring: (name: string) => `Bring ${name} a launch`,
  type: 'Type a launch',
  rail: 'makes instruments',
} as const;

/** Empty-state line inside the market-evidence card; paired with its action. */
export const MARKET_EMPTY_HINT = 'No comparison on this slip yet.';

export const PYTH_PRO_ABOUT =
  'Equity and xStock reference via Pyth Pro.';

export const VENUE_DUPLEX_ABOUT =
  'Backed or Jupiter stock reference vs Jupiter venue USD for the same mint.';

export const COINGECKO_PROOF_ABOUT =
  'CoinGecko coin aggregate and RWA tokenized aggregate vs the top Solana pool for the same mint. The 24h path aligns token, RWA, and pool candle history on fixed 15-minute anchors; missing prints stay blank.';

export const COINGECKO_PROOF_TITLE = 'Independent check';

/** Fixed left-to-right tape order under the spread track. */
export const COINGECKO_TAPE_LABELS = {
  rwa: 'RWA aggregate',
  token: 'Token',
  venue: 'Solana venue',
} as const;

/** One plain-language verdict for the spread — direction words only, no judgment. */
export function coingeckoVerdict(bps: string): string {
  const n = Number(bps);
  if (!Number.isFinite(n) || n === 0) return 'Solana venue reads in line with the RWA aggregate.';
  const magnitude = bps.replace(/^-/, '');
  return n > 0
    ? `Solana venue reads ${magnitude} bps above the RWA aggregate.`
    : `Solana venue reads ${magnitude} bps below the RWA aggregate.`;
}

/** Stale banner for a served-through-throttling proof — age first, cause second. */
export function coingeckoStaleLine(observedAt: number, now = Date.now()): string {
  const mins = Math.max(0, Math.round((now - observedAt) / 60_000));
  const age = mins < 1 ? 'just now' : mins < 60 ? `${mins} min ago` : `${Math.floor(mins / 60)} h ago`;
  return `Last good reading ${age} — provider throttled, refreshing.`;
}

export const PRESTOCKS_ABOUT =
  'Issuer mark vs token — PreStocks only; not the xStock paper ticket.';

/** Foyer hero — one lede, one boundary. The lede is the plain sentence
 *  under the headline: what the house is, without the theme. */
export const FOYER_LEDE =
  'Trade tokenized US stocks by voice — any hour.';

/** Mobile hero — the positioning sentence belongs above the fold, with the
 *  eligibility boundary stated where the house first speaks, not nine
 *  screens down (cohort review 2026-12-04). */
export const FOYER_MOBILE_POSITIONING = 'Trade tokenized US stocks by voice — any hour.';
export const FOYER_MOBILE_PROMPT = 'Say or type your stock instruction.';
export const FOYER_MOBILE_BOUNDARY = 'Paper is open to everyone. Live desks are not available to US persons.';

/** Foyer headline follows the listing exchange's session. `pending` is the
 *  SSR / first-paint line, before the client knows the time. */
export const FOYER_HEADLINES = {
  pending: ['The exchange closes.', 'This book doesn’t.'],
  closed: ['The floor is dark.', 'The line is open.'],
  open: ['The floor is loud.', 'The line outlasts the bell.'],
} as const;

/** Said once per open line so a human name never reads as a human broker. */
export const LINE_IDENTITY = 'AI broker';

/** The house turret — one line in, lamps out (docs/UX.md §4.1). */
export const TURRET_COPY = {
  hold: 'Hold to dictate',
  listening: 'Listening — release to send',
  transcribing: 'Writing it down…',
  hint: 'Hold to dictate an instruction, or type. Watch the lamps.',
  micNote: 'The browser asks for the microphone only while you hold. Typing works the same.',
  heard: 'Heard:',
  lampMatch: 'Carries this',
  lampQuiet: 'Not on this line',
  planned: 'not yet seated',
  handset: 'The house line, wherever you are on the page.',
  /** First-visit affordance: a small inline link to the example call
   *  below. Renders alongside the hint when no recording is in the
   *  foreground — the visitor sees the desk work *before* they have
   *  to lift the receiver. */
  hearTheDesk: 'Hear the desk work',
  /** Label over the one-tap example sentences. Shown on an empty line and
   *  after an unmatched one — never once the lamps are lit. */
  tryLine: 'Try one — watch the lamps:',
} as const;

/** What an onchain gap on the wire is measured against. */
export const WIRE_GAP_REFERENCE = 'vs stock';

/**
 * The wire-gap explainer — the panel a visitor meets when they open a gap
 * disclosure on the live wire. Reviewed copy: what the gap is, what it is
 * not (an estimate, a prediction, a trade signal), and that readings are
 * indicative. Never recommends, never predicts direction, never advises.
 */
export const WIRE_GAP_EXPLAINER = {
  kicker: 'THE GAP',
  title: 'What the gap on the wire means',
  body:
    'The gap is the difference between a token’s onchain venue mark and the desk’s stock reference, in basis points. It shows how far the venue price has moved from the reference — context only, not an estimate to trade on, not a prediction, and not a signal to act. Venue marks are indicative readings; refresh the tape for fresh ones.',
  close: 'Close explanation',
} as const;

export const FOYER_BOUNDARY = 'Paper by default. Only you can sign.';

/** First-exposure captions that teach an ambient signal once, then retire.
 *  Keys are stable per browser (`claflin.signals.v1.*`); the text equivalent
 *  of each signal stays available on tap and to assistive tech permanently. */
export const SIGNAL_CAPTIONS = {
  lampCool: 'The room cools when readings go stale — the tape keeps the last known marks.',
  fuseDrain: 'The brass rule drains as the estimate expires — refresh for fresh terms.',
  stampThud: 'That thud is the filing stamp — paper filed, nothing moved.',
} as const;

export type SignalCaptionKey = keyof typeof SIGNAL_CAPTIONS;
