'use client';

import { useState } from 'react';
import type { JesseDesk } from '@/lib/solana/useJesseDesk';
import type { CommandResult, JesseDraft } from '@/lib/solana/contracts';
import { parseJesseUtterance, type JesseSpeechParse } from '@/lib/jesse/speech';
import { RoomCommandBar } from './RoomCommandBar';
import styles from './WorkingDesk.module.css';

/**
 * Typed command line — same grammar as spoken input, same applyJesseCommand path.
 * Renders on the shared RoomCommandBar primitive so every room types alike.
 */
export function JesseCommandBar({
  jesse,
  onHeard,
  onParsed,
}: {
  jesse: JesseDesk;
  onHeard?: (text: string) => void;
  /** Called with the parse, its result, and the draft the phrase was parsed
      against — the slip uses it to mark which words wrote which values. */
  onParsed?: (parse: JesseSpeechParse, result: CommandResult, priorDraft: JesseDraft) => void;
}) {
  const [note, setNote] = useState<string | null>(null);

  const submit = async (heard: string) => {
    setNote(null);
    onHeard?.(heard);
    const priorDraft = jesse.state.draft;
    const parsed = parseJesseUtterance(heard, priorDraft, jesse.state.quote?.id ?? null);
    if (!parsed.command) {
      setNote('I didn’t catch a supported instruction. Try “buy 100 USDC of AAPLx” or “compare NVIDIA xStock”.');
      return;
    }
    const result = await jesse.run(parsed.command);
    onParsed?.(parsed, result, priorDraft);
    setNote(result.spokenText);
  };

  return (
    <>
      <RoomCommandBar label="Tell Jesse — the same desk answers" placeholder="e.g. buy 100 USDC of AAPLx" onSubmit={submit} />
      {note && <p className={styles.callNote} role="status">{note}</p>}
    </>
  );
}
