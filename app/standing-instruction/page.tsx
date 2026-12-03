import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {
  ECONOMICS,
  EVIDENCE_MATRIX,
  MANDATE_BOUNDS,
  PRODUCT_PREVIEW,
  PROOF_CONTRACTS,
  PROOF_LOOPS,
  STANDING_PROOF,
  VERIFICATION_STEPS,
} from '@/lib/proof/standing-instruction';
import { StandingLivePanel } from '@/components/proof/StandingLivePanel';
import styles from './StandingInstruction.module.css';

export const metadata: Metadata = {
  title: 'Standing instruction — testnet mechanism proof',
  description:
    'A client-signed bounded exit, enforced by a Reactive contract on Lasna from Base Sepolia events. Evidence, economics, limits, and product design preview.',
  openGraph: {
    title: 'Standing instruction — testnet mechanism proof',
    description:
      'Not another stop-loss bot: a bounded mandate with always-open withdrawal and a heartbeat that makes feed silence enforceable.',
    images: ['/standing-instruction/card.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Standing instruction — testnet mechanism proof',
    description:
      'Not another stop-loss bot: a bounded mandate with always-open withdrawal and a heartbeat that makes feed silence enforceable.',
    images: ['/standing-instruction/card.png'],
  },
  robots: { index: true, follow: true },
};

function ExternalLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={className}>
      {children}
    </a>
  );
}

function ProofMark() {
  return (
    <div className={styles.markFrame} aria-hidden="true">
      <Image src="/standing-instruction/mark.svg" alt="" width={512} height={512} className={styles.mark} priority />
      <div className={styles.markCaption}>
        <span>bounded mandate</span>
        <span>heartbeat evidence</span>
      </div>
    </div>
  );
}

function SequenceDiagram() {
  const steps = [
    ['Client', 'signs one bounded instruction'],
    ['Base Sepolia', 'venue and feed marks emit events'],
    ['Lasna', 'Reactive logic evaluates trigger and silence'],
    ['Callback vault', 'executes only the signed bounded exit'],
  ];
  return (
    <ol className={styles.sequence} aria-label="Standing instruction enforcement sequence">
      {steps.map(([title, body], index) => (
        <li key={title}>
          <span className={styles.sequenceIndex}>{String(index + 1).padStart(2, '0')}</span>
          <strong>{title}</strong>
          <span>{body}</span>
        </li>
      ))}
    </ol>
  );
}

function ProductPreview() {
  return (
    <div className={styles.previewGrid}>
      {PRODUCT_PREVIEW.map(panel => (
        <article key={panel.step} className={styles.previewPanel}>
          <p className={styles.previewStep}>{panel.step}</p>
          <h3>{panel.title}</h3>
          <div className={styles.mockWindow} aria-hidden="true">
            <div className={styles.mockBar}>
              <i /><i /><i />
            </div>
            <div className={styles.mockBody}>
              {panel.fields.map((field, index) => (
                <div className={styles.mockRow} key={field}>
                  <span>{field}</span>
                  <i style={{ width: `${58 + ((index * 13) % 28)}%` }} />
                </div>
              ))}
              {panel.step.startsWith('03') ? (
                <div className={styles.withdrawRail}>Withdrawal remains available</div>
              ) : null}
            </div>
          </div>
          <p>{panel.note}</p>
        </article>
      ))}
    </div>
  );
}

export default function StandingInstructionProofPage() {
  return (
    <main className={styles.page} id="main-content">
      <section className={styles.hero} aria-labelledby="page-title">
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>Reactive Omni Buildathon · {STANDING_PROOF.track}</p>
          <h1 id="page-title">A standing instruction that keeps its own hours.</h1>
          <p className={styles.standfirst}>
            A client signs one bounded exit instruction — one direction, a size cap, an expiry, and an
            always-open withdrawal path. A Reactive contract on Lasna enforces it from Base Sepolia
            events while the client is away.
          </p>
          <div className={styles.truthStrip} aria-label="Scope boundaries">
            <span>Testnet only</span>
            <span>No custody decision</span>
            <span>No production claim</span>
          </div>
          <div className={styles.heroActions}>
            <ExternalLink href={STANDING_PROOF.video} className={styles.primaryAction}>Watch the {STANDING_PROOF.videoDuration} demo</ExternalLink>
            <ExternalLink href={STANDING_PROOF.entryPath} className={styles.secondaryAction}>Inspect the submitted source</ExternalLink>
          </div>
        </div>
        <ProofMark />
      </section>

      <section className={styles.section} aria-labelledby="difference">
        <div className={styles.sectionHeading}>
          <p className={styles.kicker}>The distinction</p>
          <h2 id="difference">Not another stop-loss bot.</h2>
        </div>
        <div className={styles.differenceGrid}>
          <p className={styles.largeCopy}>
            Most protective-order demos optimize the trigger. This proof isolates the missing mandate
            layer: the client signs narrow authority before enforcement, and the mechanism can do only
            what that authority says. The heartbeat matters because a silent feed is not a neutral event;
            it is exactly when protection can fail.
          </p>
          <div className={styles.boundsGrid}>
            {MANDATE_BOUNDS.map(bound => (
              <article key={bound.title}>
                <h3>{bound.title}</h3>
                <p>{bound.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.darkPanel}`} aria-labelledby="sequence">
        <div className={styles.sectionHeading}>
          <p className={styles.kicker}>Trust model</p>
          <h2 id="sequence">Events cross chains. Authority does not expand.</h2>
        </div>
        <SequenceDiagram />
        <p className={styles.panelNote}>
          The client withdrawal rail remains independent of the automation layer. Reactive Network is a
          liveness and delivery dependency for enforcement, not a discretionary trading principal.
        </p>
      </section>

      <section className={styles.section} aria-labelledby="evidence">
        <div className={styles.sectionHeading}>
          <p className={styles.kicker}>Measured evidence</p>
          <h2 id="evidence">Two complete loops, negative cases included.</h2>
        </div>
        <div className={styles.loopGrid}>
          {PROOF_LOOPS.map(loop => (
            <article key={loop.id} className={styles.loopCard}>
              <div>
                <p className={styles.loopEyebrow}>{loop.latency}</p>
                <h3>{loop.title}</h3>
                <p>{loop.verdict}</p>
              </div>
              <ol className={styles.txList}>
                {loop.transactions.map(tx => (
                  <li key={tx.href}>
                    <ExternalLink href={tx.href}>{tx.label} ↗</ExternalLink>
                    {tx.note ? <span>{tx.note}</span> : null}
                  </li>
                ))}
              </ol>
            </article>
          ))}
        </div>

        <div className={styles.tableWrap}>
          <table className={styles.evidenceTable}>
            <caption>Evidence matrix</caption>
            <tbody>
              {EVIDENCE_MATRIX.map(([caseName, result]) => (
                <tr key={caseName}>
                  <th scope="row">{caseName}</th>
                  <td>{result}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="live-state">
        <div className={styles.sectionHeading}>
          <p className={styles.kicker}>Live read-only integration</p>
          <h2 id="live-state">The proof page reads the testnet contracts directly.</h2>
          <p className={styles.previewDisclaimer}>
            This panel performs public <code>eth_call</code> reads through the app server. It is evidence
            telemetry, not account access: no wallet connection, no signing, no transaction path.
          </p>
        </div>
        <StandingLivePanel />
      </section>

      <section className={`${styles.section} ${styles.paperPanel}`} aria-labelledby="contracts">
        <div className={styles.sectionHeading}>
          <p className={styles.kicker}>Deployments</p>
          <h2 id="contracts">Everything is testnet-scoped and inspectable.</h2>
        </div>
        <div className={styles.contractGrid}>
          {PROOF_CONTRACTS.map(contract => (
            <ExternalLink key={contract.address} href={contract.href} className={styles.contractCard}>
              <span>{contract.network}</span>
              <strong>{contract.name}</strong>
              <code>{contract.address}</code>
            </ExternalLink>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="economics">
        <div className={styles.sectionHeading}>
          <p className={styles.kicker}>Operating cost</p>
          <h2 id="economics">Cadence is an economic design decision.</h2>
        </div>
        <div className={styles.economicsGrid}>
          {ECONOMICS.map(([label, value, note]) => (
            <article key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
              <p>{note}</p>
            </article>
          ))}
        </div>
        <p className={styles.smallPrint}>
          Lasna gas price and lREACT testnet economics have no market relationship to mainnet REACT.
          These measurements size the mechanism; they do not price a production deployment.
        </p>
      </section>

      <section className={`${styles.section} ${styles.designPreview}`} aria-labelledby="product-preview">
        <div className={styles.sectionHeading}>
          <p className={styles.kicker}>Product design preview</p>
          <h2 id="product-preview">How the mandate should feel before it exists as a product.</h2>
          <p className={styles.previewDisclaimer}>
            Design preview only — this is not a deployed product surface and does not claim that mandate
            creation UX is implemented.
          </p>
        </div>
        <div className={styles.specimenSlip}>
          <p className={styles.specimenKicker}>Specimen review copy</p>
          <blockquote>
            “You are signing permission for this mechanism to exit <strong>up to the stated maximum</strong>,
            in the stated direction, if the named condition occurs before expiry. It cannot buy. It cannot
            exceed the cap. It cannot act after expiry. It cannot choose a different outcome. You may withdraw
            the position yourself while this instruction remains open. Execution depends on chain liveness,
            venue liquidity, oracle availability, and automation-layer operation; it is not a guarantee.”
          </blockquote>
        </div>
        <ProductPreview />
      </section>

      <section className={`${styles.section} ${styles.darkPanel}`} aria-labelledby="verify">
        <div className={styles.sectionHeading}>
          <p className={styles.kicker}>Judge verification</p>
          <h2 id="verify">Five checks, then the limits.</h2>
        </div>
        <div className={styles.verifyGrid}>
          <ol className={styles.verifyList}>
            {VERIFICATION_STEPS.map(step => <li key={step}>{step}</li>)}
          </ol>
          <div className={styles.reproduce}>
            <p>Fresh-clone reproduction</p>
            <pre><code>{`git clone --branch reactive-omni-2026 --recurse-submodules https://github.com/sneldao/claflin.git
cd claflin/spikes/reactive-standing-instruction
forge test`}</code></pre>
            <ExternalLink href={STANDING_PROOF.pinnedEvidence}>Open pinned evidence commit ↗</ExternalLink>
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="limits">
        <div className={styles.limitsBox}>
          <p className={styles.kicker}>Honest limits</p>
          <h2 id="limits">What this proof does not claim.</h2>
          <p>
            Mock venue and mock liquidity only. This does not prove a real protective exit can fill out
            of hours. Custody remains an open product decision. Mainnet economics are not measured. No
            Solana or Robinhood Chain path is claimed. The contracts are small and tested, but unaudited.
          </p>
        </div>
      </section>

      <footer className={styles.footer}>
        <Link href="/standing">Read the standing notice</Link>
        <ExternalLink href={STANDING_PROOF.repo}>Canonical repository ↗</ExternalLink>
        <Link href="/">← Back to the office</Link>
      </footer>
    </main>
  );
}
