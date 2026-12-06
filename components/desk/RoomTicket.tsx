'use client';

import type { ReactNode, Ref } from 'react';
import { TryPaperDoor } from './TryPaperDoor';
import styles from './WorkingDesk.module.css';

/** The blank slip's ghost example plus its one-tap door. */
export type BlankSlipDoor = {
  example: string;
  srExample: string;
  onTry?: () => void;
};

/**
 * The ticket's paper chrome, shared by every tape desk: one section, one
 * masthead, one heading, the blank slip's ghost + one-tap door, and the
 * surface keyed to the view. Desks keep their own machines — this owns
 * only the skeleton, so the blank-slip rule ("a blank slip shows a ghost
 * sentence + a one-tap door, never the full form") and the section
 * contract hold in one place.
 */
export function RoomTicket({
  view,
  labelledBy = 'instruction-title',
  className,
  dataForeground,
  dataSlip,
  dataAcknowledged,
  dataDeskOpen,
  top = null,
  masthead,
  note = null,
  title,
  headingRef,
  blank = null,
  below = null,
  surfaceKey,
  footer = null,
  children,
}: {
  /** data-ticket-view: blank, draft, pending, review, receipt, missing … */
  view: string;
  labelledBy?: string;
  /** Extra section classes beside styles.ticket (recorded, blankSlip …). */
  className?: string;
  dataForeground?: string;
  dataSlip?: string;
  dataAcknowledged?: string;
  dataDeskOpen?: boolean;
  /** Stamps and furniture above the masthead. */
  top?: ReactNode;
  /** The paperTop masthead. */
  masthead: ReactNode;
  /** Carried lines and rails between masthead and heading. */
  note?: ReactNode;
  /** The h1 — null when the branch renders its own heading inside. */
  title?: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
  /** The blank slip's ghost example + one-tap door. */
  blank?: BlankSlipDoor | null;
  /** Nodes between the ghost door and the surface (tapes, stamps …). */
  below?: ReactNode;
  /** Surface remount key — defaults to the view. */
  surfaceKey?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const isBlank = view === 'blank';
  return (
    <section
      id="instruction"
      className={className ? `${styles.ticket} ${className}` : styles.ticket}
      aria-labelledby={labelledBy}
      data-ticket-view={view}
      data-foreground={dataForeground}
      data-slip={dataSlip}
      data-acknowledged={dataAcknowledged}
      data-desk-open={dataDeskOpen ? 'true' : undefined}
    >
      {top}
      {masthead}
      {note}
      {title ? <h1 id={labelledBy} ref={headingRef} tabIndex={-1}>{title}</h1> : null}
      {isBlank && blank && (
        <p className={styles.slipGhost}>
          <span aria-hidden="true">{blank.example}<i className={styles.slipCaret} /></span>
          <span className={styles.srOnly}>{blank.srExample}</span>
        </p>
      )}
      {isBlank && blank?.onTry && <TryPaperDoor onTry={blank.onTry} />}
      {below}
      <div className={styles.ticketSurface} key={surfaceKey ?? view}>
        {children}
      </div>
      {footer}
    </section>
  );
}
