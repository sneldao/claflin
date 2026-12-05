'use client';

import { Fragment, useMemo, useState, type MouseEvent } from 'react';
import { getHouseDesk, type HouseDeskId } from '@/lib/house';
import type { EntryIntent } from '@/lib/house-entry';
import { entryIntentWithInstruction } from '@/lib/house-entry';
import { instructionIssue } from '@/lib/trading/instruction-safety';
import type { InstrumentOffering } from '@/lib/desk/contracts';
import {
  mandateLabel,
  offeringCapabilityText,
  offeringGroupsForInstruction,
  offeringProductGroups,
  openDesksForOffering,
  railLabel,
} from '@/lib/desk/offerings-presentation';
import { offeringForId } from '@/lib/desk/offerings';
import { boardRows, formatGap, formatGapPlain, formatObservedAt, shortAddress, type BoardRow } from '@/lib/desk/board';
import { trackFunnel } from '@/lib/funnel/client';
import type { DeskMark, MarksResult } from '@/lib/trading/marks-shared';
import foyerStyles from './HouseFoyer.module.css';

function offeringHref(offeringId: string, deskId: HouseDeskId): string {
  return `/?desk=${deskId}&offering=${encodeURIComponent(offeringId)}`;
}

type MarksRead = { result: MarksResult | null; failed: boolean };

/** One line per product family on the board's folded index. */
function mandateIndex(): readonly { mandateId: string; label: string; count: number; rail: string; quoteAsset: string }[] {
  const families = new Map<string, { label: string; count: number; rail: string; quoteAsset: string }>();
  for (const group of offeringProductGroups()) {
    for (const offering of group.offerings) {
      const existing = families.get(offering.mandateId);
      if (existing) { existing.count += 1; continue; }
      families.set(offering.mandateId, {
        label: mandateLabel(offering),
        count: 1,
        rail: railLabel(offering.rail),
        quoteAsset: offering.quoteAsset ?? 'the desk’s settlement asset',
      });
    }
  }
  return [...families.entries()].map(([mandateId, family]) => ({ mandateId, ...family }));
}

/**
 * The house board: every verified offering in one table — token, issuer,
 * rail, venue, the token's mark, the desk's stock reference and the gap
 * between them — with each number's source and time, and a row that opens
 * to show the contract, what the token legally is, and who may hold it.
 */
export function HouseOfferings({ onEnter, instruction = '', instructionSource = 'typed', marks }: {
  onEnter: (id: HouseDeskId, offeringId?: string, intent?: EntryIntent | null) => void;
  instruction?: string;
  instructionSource?: 'spoken' | 'typed' | 'picked';
  /** Marks already read by the foyer, keyed by desk; the board never fetches. */
  marks?: Partial<Record<HouseDeskId, MarksRead | null>>;
}) {
  const groups = useMemo(() => offeringGroupsForInstruction(instruction), [instruction]);
  const [open, setOpen] = useState<string | null>(null);
  /* The whole book is a reference, not a landing — it stays folded until the
     visitor names something or asks to see it all. */
  const [bookOpen, setBookOpen] = useState(false);
  const filtering = instruction.trim().length > 0;
  const showTable = filtering || bookOpen;

  const markIndex = useMemo(() => {
    const index = new Map<string, DeskMark>();
    for (const read of Object.values(marks ?? {})) {
      for (const mark of read?.result?.marks ?? []) index.set(mark.instrumentId, mark);
    }
    return index;
  }, [marks]);

  const loaded = (offering: InstrumentOffering) => offering.deskIds.some(id => {
    const read = marks?.[id as HouseDeskId];
    return Boolean(read && (read.result || read.failed));
  });

  const rows = boardRows(groups, markIndex, loaded);
  const allOfferings = groups.flatMap(group => group.offerings);
  const capability = allOfferings.length > 0
    ? offeringCapabilityText(allOfferings[0], allOfferings.flatMap(o => openDesksForOffering(o).map(d => d.id)))
    : null;

  const unsafe = Boolean(instructionIssue(instruction));

  const enter = (offering: Pick<InstrumentOffering, 'offeringId'>, deskId: HouseDeskId) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (unsafe) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
    /* The instruction is not just a filter — its side and amount ride along
       onto the ticket the desk opens with. */
    onEnter(deskId, offering.offeringId, entryIntentWithInstruction(instruction, instructionSource));
  };

  return (
    <section className={foyerStyles.offerings} id="house-offerings" aria-labelledby="house-offerings-title">
      <div className={foyerStyles.offeringsIntro}>
        <p className={foyerStyles.kicker}>THE BOARD</p>
        <h2 id="house-offerings-title">Every verified offering.</h2>
        <p>
          Each row is one token on one rail. The same company on two rails is two
          different products, and the house never swaps one for the other.
        </p>
        <p className={foyerStyles.boardRailNote}>
          Same stock, different token + rail = different offering. No silent substitution.
        </p>
      </div>

      <div className={foyerStyles.boardWrap} aria-live="polite">
        {!showTable ? (
          <div className={foyerStyles.bookIndex}>
            {mandateIndex().map(family => (
              <button
                key={family.mandateId}
                type="button"
                className={foyerStyles.bookIndexRow}
                onClick={() => setBookOpen(true)}
              >
                <span className={foyerStyles.bookIndexLabel}>{family.label}</span>
                <span className={foyerStyles.bookIndexMeta}>
                  {family.count} {family.count === 1 ? 'token' : 'tokens'} · {family.rail} · {family.quoteAsset}
                </span>
              </button>
            ))}
            <p className={foyerStyles.bookIndexHint}>
              Name a company or ticker above, or open the full book.
            </p>
          </div>
        ) : rows.length === 0 ? (
          <p className={foyerStyles.noOfferings} role="status">
            No verified offering matches that instruction yet. Try a ticker or company name.
          </p>
        ) : (
          <>
          <table className={foyerStyles.board}>
            <caption className={foyerStyles.boardCaption}>
              Quoted in the desk’s settlement asset — USDC or USDG. {capability}. Marks are
              indicative references, not offers; the desk quotes the venue when you ask.
            </caption>
            <thead>
              <tr>
                <th scope="col">Token</th>
                <th scope="col">Issuer</th>
                <th scope="col">Rail · venue</th>
                <th scope="col" className={foyerStyles.num}>Token mark</th>
                <th scope="col" className={foyerStyles.num}>Stock ref</th>
                <th scope="col" className={foyerStyles.num}>Venue mark</th>
                <th scope="col" className={foyerStyles.num}>Gap</th>
                <th scope="col"><span className={foyerStyles.srOnly}>Desk</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(row => {
                const expanded = open === row.offeringId;
                const detailsId = `board-${row.symbol}`;
                return (
                  <Fragment key={row.offeringId}>
                    <tr className={foyerStyles.boardRow} data-expanded={expanded}>
                      <th scope="row">
                        <button
                          type="button"
                          className={foyerStyles.boardToggle}
                          aria-expanded={expanded}
                          aria-controls={detailsId}
                          onClick={() => {
                            const opening = !expanded;
                            setOpen(expanded ? null : row.offeringId);
                            if (opening) trackFunnel({ event: 'offering_dossier_opened' });
                          }}
                        >
                          <span className={foyerStyles.boardSymbol}>{row.symbol}</span>
                          <span className={foyerStyles.boardName}>{row.name}</span>
                        </button>
                      </th>
                      <td data-label="Issuer">
                        <span className={foyerStyles.boardIssuer}>{row.issuer}</span>
                        <span className={foyerStyles.boardSub}>{row.product}</span>
                      </td>
                      <td data-label="Rail · venue">
                        <span>{row.rail}</span>
                        <span className={foyerStyles.boardSub}>{row.venue}</span>
                      </td>
                      <td className={foyerStyles.num} data-label="Token mark"><MarkCell row={row} /></td>
                      <td className={foyerStyles.num} data-label="Stock ref">
                        {row.stockRef ? <span>${row.stockRef}</span> : <span className={foyerStyles.boardMissing}>—</span>}
                        {row.stockRefSource && <span className={foyerStyles.boardSub}>{row.stockRefSource}</span>}
                      </td>
                      <td className={foyerStyles.num} data-label="Venue mark">
                        {row.venueMark ? <span>${row.venueMark}</span> : <span className={foyerStyles.boardMissing}>—</span>}
                        {row.venueMarkSource && <span className={foyerStyles.boardSub}>
                          {row.venueMarkSource}{row.venueMarkAt ? ` · ${formatObservedAt(row.venueMarkAt)}` : ''}
                        </span>}
                        {row.venueMarkVolume24hUsd && <span className={foyerStyles.boardSub}>
                          24h volume · {row.venueMarkVolume24hUsd} USDG
                        </span>}
                      </td>
                      <td className={foyerStyles.num} data-label="Gap">
                        {row.gapBps != null
                          ? <span className={foyerStyles.boardGap} data-sign={Math.sign(row.gapBps)}>{formatGap(row.gapBps)}</span>
                          : <span className={foyerStyles.boardMissing} title={row.gapNote}>—</span>}
                        <span className={foyerStyles.boardSub}>{row.gapBps != null ? 'vs stock' : row.gapNote}</span>
                      </td>
                      <td>
                        <DeskLinks row={row} enter={enter} unsafe={unsafe} />
                      </td>
                    </tr>
                    <tr id={detailsId} className={foyerStyles.boardDetails} hidden={!expanded}>
                      <td colSpan={8}>
                        <RowDetails row={row} />
                      </td>
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
          <ul className={foyerStyles.boardCards} aria-label="Offerings as cards">
            {rows.map(row => {
              const expanded = open === row.offeringId;
              const detailsId = `board-card-${row.symbol}`;
              const gapPlain = row.gapBps != null
                ? formatGapPlain(row.gapBps, row.tokenMark, row.stockRef)
                : row.gapNote;
              return (
                <li key={row.offeringId} className={foyerStyles.boardCard} data-expanded={expanded}>
                  <div className={foyerStyles.boardCardHead}>
                    <div>
                      <span className={foyerStyles.boardSymbol}>{row.symbol}</span>
                      <span className={foyerStyles.boardName}>{row.name}</span>
                    </div>
                    <span className={foyerStyles.boardCardPrice}>
                      {row.tokenMark ? `$${row.tokenMark}` : '—'}
                    </span>
                  </div>
                  <p className={foyerStyles.boardCardMeta}>{row.rail} · {row.venue} · {row.quoteAsset}</p>
                  <dl className={foyerStyles.boardCardPairs}>
                    <div><dt>Stock ref</dt><dd>{row.stockRef ? `$${row.stockRef}` : '—'}</dd></div>
                    <div><dt>Gap</dt><dd>{gapPlain}</dd></div>
                    <div><dt>Mark</dt><dd>{row.markState === 'stale' ? 'STALE · ' : ''}{row.markSource ?? 'unavailable'}{row.markAt ? ` · ${formatObservedAt(row.markAt)}` : ''}</dd></div>
                  </dl>
                  <div className={foyerStyles.boardCardActions}>
                    <button
                      type="button"
                      className={foyerStyles.boardCardDetails}
                      aria-expanded={expanded}
                      aria-controls={detailsId}
                      onClick={() => {
                        const opening = !expanded;
                        setOpen(expanded ? null : row.offeringId);
                        if (opening) trackFunnel({ event: 'offering_dossier_opened' });
                      }}
                    >
                      {expanded ? 'Hide details' : 'Details'}
                    </button>
                    <DeskLinks row={row} enter={enter} unsafe={unsafe} />
                  </div>
                  {expanded && (
                    <div id={detailsId} className={foyerStyles.boardCardDossier}>
                      <RowDetails row={row} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          </>
        )}
      </div>
    </section>
  );
}

const UNIT_WORDS: Readonly<Record<string, string>> = Object.freeze({
  USDC: 'USDC you spend',
  token: 'tokens you sell',
  'scaled-token': 'tokens you sell (after the issuer’s multiplier)',
});

function unitWords(policy: InstrumentOffering['unitPolicy']): string {
  return `Buy in ${UNIT_WORDS[policy.buy] ?? policy.buy} · sell in ${UNIT_WORDS[policy.sell] ?? policy.sell}`;
}

function MarkCell({ row }: { row: BoardRow }) {
  if (row.markState === 'pending') return <span className={foyerStyles.boardMissing}>Reading…</span>;
  if (!row.tokenMark) return <><span className={foyerStyles.boardMissing}>—</span><span className={foyerStyles.boardSub}>unavailable</span></>;
  return (
    <>
      <span>${row.tokenMark}</span>
      <span className={foyerStyles.boardSub}>
        {row.markState === 'stale' && <strong className={foyerStyles.boardStale}>STALE · </strong>}
        {row.markSource}{row.markAt ? ` · ${formatObservedAt(row.markAt)}` : ''}
      </span>
    </>
  );
}

function DeskLinks({ row, enter, unsafe = false }: { row: BoardRow; enter: (offering: Pick<InstrumentOffering, 'offeringId'>, deskId: HouseDeskId) => (event: MouseEvent<HTMLAnchorElement>) => void; unsafe?: boolean }) {
  if (row.deskIds.length === 0) return <span className={foyerStyles.boardMissing}>No open desk</span>;
  return (
    <span className={foyerStyles.boardDesks}>
      {row.deskIds.map(id => {
        const desk = getHouseDesk(id);
        return (
          <a
            key={id}
            href={offeringHref(row.offeringId, id)}
            aria-label={`Open ${desk?.shortName ?? id}’s desk for ${row.symbol}`}
            aria-disabled={unsafe || undefined}
            onClick={enter(row, id)}
          >
            Open {desk?.shortName ?? id}’s desk
          </a>
        );
      })}
    </span>
  );
}

function RowDetails({ row }: { row: BoardRow }) {
  const offering = offeringForId(row.offeringId);
  const whyDesk = offering
    ? offeringCapabilityText(offering, openDesksForOffering(offering).map(d => d.id))
    : null;
  return (
    <div className={foyerStyles.boardDossier}>
      {whyDesk && (
        <p className={foyerStyles.boardWhy}>
          <strong>Why this desk?</strong> {whyDesk}.
        </p>
      )}
      {row.facts && (
        <dl>
          <div><dt>What it is</dt><dd>{row.facts.what}</dd></div>
          <div><dt>What you get</dt><dd>{row.facts.rights}</dd></div>
          <div><dt>Who it is for</dt><dd>{row.facts.eligibility}</dd></div>
        </dl>
      )}
      <dl>
        <div>
          <dt>{row.rail === 'Solana' ? 'Mint' : 'Contract'}</dt>
          <dd>
            {row.explorerUrl
              ? <a href={row.explorerUrl} target="_blank" rel="noreferrer" className={foyerStyles.boardAddress}>{shortAddress(row.address)} ↗</a>
              : <code className={foyerStyles.boardAddress}>{shortAddress(row.address)}</code>}
          </dd>
        </div>
        {offering && <div><dt>Amounts</dt><dd>{unitWords(offering.unitPolicy)}</dd></div>}
        <div><dt>Gap</dt><dd>{row.gapNote}.</dd></div>
        {row.facts && (
          <div>
            <dt>Source</dt>
            <dd><a href={row.facts.sourceUrl} target="_blank" rel="noreferrer">{row.facts.sourceLabel} ↗</a></dd>
          </div>
        )}
      </dl>
    </div>
  );
}
