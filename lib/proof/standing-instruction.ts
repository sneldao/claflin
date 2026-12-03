/**
 * Submission-facing evidence for the Reactive standing-instruction mechanism
 * proof. Keep this factual and testnet-scoped: this file is the source the
 * public proof page renders, not a marketing claims sheet.
 */

export const STANDING_PROOF = {
  title: 'Standing instruction',
  track: 'Set It and Forget It',
  repo: 'https://github.com/sneldao/claflin',
  entryPath: 'https://github.com/sneldao/claflin/tree/reactive-omni-2026/spikes/reactive-standing-instruction',
  pinnedEvidence:
    'https://github.com/sneldao/claflin/tree/2fc7036469300dbfadb4b65f18288f4aad25bf17/spikes/reactive-standing-instruction',
  video: 'https://www.youtube.com/watch?v=UaMz1k1p5Ks',
  videoShort: 'https://youtu.be/UaMz1k1p5Ks',
  videoDuration: '2:45',
  reactiveChain: 'Lasna testnet · chain ID 5318007',
  settlementChain: 'Base Sepolia · chain ID 84532',
} as const;

export interface ExplorerLink {
  label: string;
  href: string;
  note?: string;
}

export interface ProofContract {
  name: string;
  network: 'Base Sepolia' | 'Lasna';
  address: `0x${string}`;
  href: string;
}

const baseTx = (hash: `0x${string}`) => `https://sepolia.basescan.org/tx/${hash}`;
const baseAddress = (address: `0x${string}`) => `https://sepolia.basescan.org/address/${address}`;
const lasnaTx = (hash: `0x${string}`) => `https://lasna.reactscan.net/tx/${hash}`;
const lasnaAddress = (address: `0x${string}`) => `https://lasna.reactscan.net/address/${address}`;

export const PROOF_CONTRACTS: ProofContract[] = [
  {
    name: 'MockVenue / feed events',
    network: 'Base Sepolia',
    address: '0xd137e4892FA148115fEcCf6d12fD7fe4a8e2CBB9',
    href: baseAddress('0xd137e4892FA148115fEcCf6d12fD7fe4a8e2CBB9'),
  },
  {
    name: 'Mock mandate token',
    network: 'Base Sepolia',
    address: '0xA17d768c576f13c2072c393EED1B7238aa8d5d71',
    href: baseAddress('0xA17d768c576f13c2072c393EED1B7238aa8d5d71'),
  },
  {
    name: 'Threshold Reactive contract',
    network: 'Lasna',
    address: '0x0b7EdB1054217959551247D62b84636154eB6282',
    href: lasnaAddress('0x0b7EdB1054217959551247D62b84636154eB6282'),
  },
  {
    name: 'Threshold mandate vault',
    network: 'Base Sepolia',
    address: '0xDa883f99D8085152117f4e05F19C823c6C932152',
    href: baseAddress('0xDa883f99D8085152117f4e05F19C823c6C932152'),
  },
  {
    name: 'Staleness Reactive contract',
    network: 'Lasna',
    address: '0x05C004366fc15a7D258D5d98c27cef2ea1F77c3D',
    href: lasnaAddress('0x05C004366fc15a7D258D5d98c27cef2ea1F77c3D'),
  },
  {
    name: 'Staleness mandate vault',
    network: 'Base Sepolia',
    address: '0x35F5af85D1A6a457e280fF231c0a7535a8d84B40',
    href: baseAddress('0x35F5af85D1A6a457e280fF231c0a7535a8d84B40'),
  },
];

export const PROOF_LOOPS = [
  {
    id: 'threshold',
    title: 'Threshold breach loop',
    verdict: 'Exactly one bounded callback',
    latency: '5 origin blocks · 1 second by block timestamps',
    transactions: [
      {
        label: 'Origin event',
        href: baseTx('0xe2bd7085eb9e4f92995c823b42077813fe4068b6e00665dc74be05b4eea9070e'),
        note: 'Base Sepolia block 66871973',
      },
      {
        label: 'Reactive execution',
        href: lasnaTx('0xadcd7a38cb128ca23a69051762a0d7c92ab6620af88878003a4a813c7fcc131d'),
        note: 'Lasna',
      },
      {
        label: 'Callback execution',
        href: baseTx('0x7f042f0de6d933e66058daa214f977bdf2c3e1c7debf848882982a21b2f349ca'),
        note: 'Base Sepolia block 66871978 · 183,887 gas',
      },
    ] satisfies ExplorerLink[],
  },
  {
    id: 'stale-feed',
    title: 'Feed-silence loop',
    verdict: '158 seconds of silence became enforceable',
    latency: 'reason=2 · observedStaleness=158',
    transactions: [
      {
        label: 'Origin event',
        href: baseTx('0x04cd0ade9504f9dbf34278e7437d666ce04e61b741a7563b3f9f801d48fc2cb0'),
        note: 'Base Sepolia',
      },
      {
        label: 'Reactive execution',
        href: lasnaTx('0xfa8acbf93400c153865aab0bfe46b913478559f9c9cf3bea258b159a975ceeca'),
        note: 'Lasna',
      },
      {
        label: 'Callback execution',
        href: baseTx('0xcf6a1e90879e5b28bd12b5ae847b12a49804205de70d93bcc23301976543d826'),
        note: 'Base Sepolia · 144,926 gas',
      },
    ] satisfies ExplorerLink[],
  },
] as const;

export const EVIDENCE_MATRIX = [
  ['Healthy mark', 'No callback'],
  ['Threshold breach', 'Exactly one bounded callback'],
  ['Second breach', 'No-op'],
  ['158 seconds of feed silence', 'Stale-path callback, reason=2'],
  ['Client withdrawal', 'Always open'],
  ['Forged callback caller / wrong Reactive contract', 'Reverts'],
  ['Fresh public clone', '10/10 Foundry tests passing'],
] as const;

export const ECONOMICS = [
  ['Mark observation', '108,719 gas', 'Lasna Reactive execution'],
  ['Decision requesting callback', '116,183 gas', 'Lasna Reactive execution'],
  ['Threshold callback', '183,887 gas', 'Base Sepolia'],
  ['Deployment', '1,023,756 gas', 'Reactive contract deployment'],
  ['Cron100 heartbeat', '≈ 8 lREACT/day', 'Measured at 100 gwei on Lasna'],
] as const;

export const MANDATE_BOUNDS = [
  {
    title: 'One direction',
    body: 'The instruction names the protective exit direction. It is not a general trading authority.',
  },
  {
    title: 'Size cap',
    body: 'The vault can execute no more than the signed maximum size, even if the trigger fires.',
  },
  {
    title: 'Expiry',
    body: 'The authority ends at the signed expiry. An old instruction cannot linger as a blank cheque.',
  },
  {
    title: 'Always-open withdrawal',
    body: 'The client can withdraw independently of the Reactive contract, including while the mandate is armed.',
  },
] as const;

export const PRODUCT_PREVIEW = [
  {
    step: '01 · File',
    title: 'Write the instruction in bounded terms',
    fields: ['Instrument', 'Protective floor', 'Maximum size', 'Expiry', 'Heartbeat cadence'],
    note: 'The form explains the bound before it asks for a signature.',
  },
  {
    step: '02 · Review',
    title: 'Say what the mechanism may do — and may not do',
    fields: ['Exactly one direction', 'Never above the cap', 'Never after expiry', 'No discretion', 'No custody decision implied'],
    note: 'The review copy treats enforcement as machinery, not a promise of a fill.',
  },
  {
    step: '03 · Monitor',
    title: 'Show the mandate, the heartbeat, and the exit rail',
    fields: ['Armed / fired / expired', 'Last observed mark', 'Feed age', 'Evidence transactions', 'Withdraw always available'],
    note: 'The client can see the automation layer without confusing it for custody.',
  },
] as const;

export const VERIFICATION_STEPS = [
  'Open the threshold origin and callback transactions; confirm blocks 66871973 → 66871978.',
  'Open the stale-feed path; confirm 158 seconds of silence produced a callback.',
  'Confirm every deployment is Lasna/Base Sepolia testnet; there is no Reactive mainnet deployment.',
  'Clone with submodules and run forge test; expect 10/10 passing.',
  'Read the honest limits before evaluating product scope.',
] as const;
