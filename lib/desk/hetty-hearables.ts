import type { MarketClock } from '../market-clock';
import type { DeskMark } from '../trading/marks-shared';
import { tapeGapLine } from './broker-take';

/* Every tap on Hetty's blotter applies — the same contract as her trade
   line, the turret chips, and the blank-slip door. The trade tap drafts;
   the tape tap answers from observed marks; the method tap opens the
   explainer. Anything unheard lifts the receiver instead. */
export const HETTY_TRY_LINE = 'buy $25 of Apple';
export const HETTY_TAPE_LINE = "what's moving on the tape?";
export const HETTY_METHOD_LINE = 'explain the estimate before I decide';

export const HETTY_HEARABLES = [
  HETTY_TRY_LINE,
  HETTY_TAPE_LINE,
  HETTY_METHOD_LINE,
] as const;

export type HettyHearableAction =
  | { action: 'trade' }
  | { action: 'tape'; note: string }
  | { action: 'method' }
  | { action: 'line' };

export function resolveHettyHearable(
  phrase: string,
  marks: readonly DeskMark[],
  clock: MarketClock | null,
): HettyHearableAction {
  if (phrase === HETTY_TRY_LINE) return { action: 'trade' };
  if (phrase === HETTY_TAPE_LINE) {
    /* Only observed marks count — a tape with nothing observed has no
       mover to name, so the receiver lifts instead of inventing one. */
    const note = tapeGapLine(marks, clock);
    return note ? { action: 'tape', note } : { action: 'line' };
  }
  if (phrase === HETTY_METHOD_LINE) return { action: 'method' };
  return { action: 'line' };
}
