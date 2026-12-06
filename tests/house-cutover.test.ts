import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import postcss from 'postcss';
import { HOUSE, HOUSE_DESKS, RETIRED_CLIENT_PATHS, isRetiredMarketplaceApi } from '../lib/house';
import { JESSE_PAPER_ENABLED } from '../lib/solana/flags';
import { TENNIE_PAPER_ENABLED } from '../lib/robinhood/flags';
import { HALLEY_PAPER_ENABLED } from '../lib/meteora/flags';

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

describe('one canonical house', () => {
  it('starts with Hetty Green, flag-gated live execution, live voice, and planned desks marked planned', () => {
    assert.equal(HOUSE_DESKS[0].id, 'hetty');
    assert.equal(HOUSE_DESKS[0].name, 'Hetty Green');
    assert.deepEqual(HOUSE_DESKS.map(d => d.market), ['Base', 'Solana', 'Robinhood Chain', 'Solana', 'Arbitrum']);
    assert.equal(HOUSE_DESKS[3].name, 'Edmond Halley');
    assert.equal(HOUSE_DESKS[4].name, 'Jay Cooke');
    assert.equal(HOUSE.liveExecutionEnabled, process.env.NEXT_PUBLIC_LIVE_EXECUTION_ENABLED === 'true');
    assert.equal(HOUSE.voiceConversationEnabled, true);
    assert.equal(HOUSE_DESKS[1].status, JESSE_PAPER_ENABLED ? 'paper' : 'planned');
    assert.equal(HOUSE_DESKS[2].status, TENNIE_PAPER_ENABLED ? 'paper' : 'planned');
    assert.equal(HOUSE_DESKS[3].status, HALLEY_PAPER_ENABLED ? 'paper' : 'planned');
    assert.equal(HOUSE_DESKS[4].status, 'planned');
  });
  it('renders the desk at root with no onboarding, directory, or automatic call entry', () => {
    const home = source('app/page.tsx');
    assert.match(home, /WorkingDesk/);
    assert.doesNotMatch(home, /Onboarding|DiscoverTab|ActiveCall|useWallet|startCall|useSearchParams|useStreak/);
    const layout = source('app/layout.tsx');
    assert.doesNotMatch(layout, /AppProviders|WidgetEngine|WalletProvider|localStorage/);
  });
  it('does not leave legacy client flows accessible via their old page routes', () => {
    const config = source('next.config.js');
    const redirectSources = ['/admin/:path*', '/broker/:id', '/dashboard', '/demo', '/list-your-broker', '/marketplace', '/profile', '/widget-probe'];
    for (const sourcePattern of redirectSources) {
      assert.ok(config.includes(`{ source: '${sourcePattern}', destination: '/', permanent: true }`), sourcePattern);
    }
    const desk = source('app/desk/page.tsx');
    assert.match(desk, /permanentRedirect\('\/'\)/);
    assert.doesNotMatch(desk, /useWallet|OnboardingFlow|Header|AgentRegistration|useEffect/);
  });
  it('has no developer navigation or directory selling points in the desk', () => {
    const desk = source('components/desk/HettyDeskSurface.tsx');
    const room = source('components/desk/DeskRoom.tsx');
    assert.doesNotMatch(desk, /href="\/desk-study"|Broker directory|Exact instrument|token decimals|per minute|Start a free call|Live access|useEligibility|YOUR AI BROKER|WELCOME TO CLAFLIN|A CONSIDERED APPROACH/);
    assert.match(desk, /The tape runs all night\./);
    assert.match(desk, /About Hetty/);
    assert.match(desk, /<ModeStamp/);
    assert.match(source('components/desk/ModeStamp.tsx'), /MODE_LABELS/);
    assert.match(source('lib/desk/ui-copy.ts'), /paper: 'PAPER'/);
    assert.match(source('lib/desk/ui-copy.ts'), /live: 'LIVE'/);
    assert.match(room, /Sound/);
    assert.doesNotMatch(room, /Hear the floor/);
    assert.doesNotMatch(desk, /startCall|auto-ring|autoRing/);
  });
  it('puts the line before the ticket (voice first) and introduces it only once', () => {
    const desk = source('components/desk/HettyDeskSurface.tsx');
    /* The desk's one lead (styles.introduction) is sanctioned while the
       ticket is untouched — but the room stays honest: no fake broker
       plate, no status prop, no desk map. The line itself is mounted once. */
    assert.doesNotMatch(desk, /<HettyStatus|styles\.hettyPlate|HOUSE_DESKS\.map/);
    assert.equal(desk.match(/<HettyCall\s/g)?.length, 1);
    assert.ok(desk.indexOf('<HettyCall ') < desk.indexOf('<TradeTicket'), 'the line leads the DOM so small screens and focus order are voice first');
    /* The ticket's paper chrome lives in the shared shell — the desk
       passes its title, the shell renders the one h1. */
    assert.match(source('components/desk/TradeTicket.tsx'), /<RoomTicket/);
    assert.match(source('components/desk/RoomTicket.tsx'), /<h1 id=\{labelledBy\}/);
  });
  it('shows continuity shells with empty states, without hiding storage failures', () => {
    const desk = source('components/desk/HettyDeskSurface.tsx');
    assert.match(desk, /PaperLedger/);
    assert.match(desk, /id="on-desk"/);
    assert.doesNotMatch(desk, /hasLedger && <PaperHistory/);
    assert.match(source('components/desk/PaperLedger.tsx'), /No paper on file yet/);
    assert.match(source('components/desk/DeskBoard.tsx'), /Nothing pinned/);
  });
  it('parses the desk stylesheets and resolves component class references per module', () => {
    const classesFor = (modulePath: string) => {
      const css = postcss.parse(source(`components/desk/${modulePath}`));
      const classes = new Set<string>();
      css.walkRules(rule => {
        for (const match of rule.selector.matchAll(/\.([A-Za-z][\w-]*)/g)) classes.add(match[1]);
      });
      return classes;
    };
    for (const component of ['WorkingDesk', 'HettyDeskSurface', 'DeskRoom', 'JesseDeskSurface', 'HettyCall', 'TradeTicket', 'DeskBoard', 'PaperHistory', 'PaperLedger', 'HouseDirectory', 'HouseFoyer', 'ClosedDesk', 'BrokerageRoom', 'TickerTape', 'ModeStamp', 'EvidencePanel', 'DeskNotice', 'HettyCallSession']) {
      const src = source(`components/desk/${component}.tsx`);
      for (const imp of src.matchAll(/import\s+(\w+)\s+from\s+['"](\.\/[\w-]+\.module\.css)['"]/g)) {
        const [, binding, specifier] = imp;
        const classes = classesFor(specifier.slice(2));
        for (const match of src.matchAll(new RegExp(`\\b${binding}\\.(\\w+)`, 'g'))) {
          assert.ok(classes.has(match[1]), `${component}: missing CSS class ${match[1]} in ${specifier}`);
        }
      }
    }
    const baseCss = postcss.parse(source('components/desk/WorkingDesk.module.css'));
    baseCss.walkRules(rule => {
      if (!/\[data-ledger="true"\]/.test(rule.selector) || !/\.ticket/.test(rule.selector)) return;
      if (!rule.nodes?.some(node => node.type === 'decl' && node.prop === 'grid-column' && node.value === '2')) return;
      let at = rule.parent;
      while (at && at.type !== 'root' && at.type !== 'atrule') at = at.parent;
      assert.equal(at?.type, 'atrule');
      assert.equal(at.name, 'media');
      assert.match(at.params, /min-width:\s*761px/);
    });
  });
  it('lets the house directory visit a desk without making planned desks trade', () => {
    const directory = source('components/desk/HouseDirectory.tsx');
    assert.match(directory, /HOUSE_DESKS/);
    assert.match(directory, /desk\.id === activeDeskId \? 'Here · planned' : 'Planned'/);
    assert.match(directory, /DESK_CAPABILITIES\.jesse\.live/);
    assert.match(directory, /onVisit/);
    assert.match(directory, /<button/);
    assert.match(directory, /desk\.access/);
    assert.doesNotMatch(directory, /requestQuote|Record paper|Ring Hetty|href=/);
    const desk = source('components/desk/WorkingDesk.tsx');
    assert.match(desk, /<ClosedDesk /);
    assert.match(desk, /HouseFoyer/);
    assert.match(desk, /enterDesk|switchDesk/);
    assert.match(source('components/desk/ClosedDesk.tsx'), /This desk is not open/);
    assert.match(source('components/desk/ClosedDesk.tsx'), /No quote, no paper file, no live order/);
    assert.doesNotMatch(source('components/desk/HettyCall.tsx'), /className=\{styles\.boardTitle\}>Hetty\./);
  });
  it('opens from a Claflin foyer with desk deep links, not Hetty by default', () => {
    const entry = source('lib/house-entry.ts');
    assert.match(entry, /claflin\.desk\.v1\.last/);
    assert.match(entry, /resolveHouseEntry/);
    assert.match(entry, /\?desk=/);
    /* The headline follows the session; its first-paint line lives in shared copy. */
    assert.match(source('lib/desk/ui-copy.ts'), /The exchange closes\./);
    assert.match(source('lib/desk/ui-copy.ts'), /This book doesn’t\./);
    assert.match(source('components/desk/HouseFoyer.tsx'), /FOYER_HEADLINES/);
    /* Foyer desk cards deep-link via `params.set('desk', id)` and still enter
     * through onEnter; the `?desk=` param is parsed back by useTradingDesk. */
    assert.match(source('components/desk/HouseFoyer.tsx'), /params\.set\('desk', id\)/);
    /* The turret owns the line cards; the foyer hands it the same enter(). */
    assert.match(source('components/desk/HouseFoyer.tsx'), /onTypeClick=\{enter\}/);
    assert.match(source('components/desk/HouseTurret.tsx'), /onTypeClick\(desk\.id\)/);
    assert.match(source('lib/trading/useTradingDesk.ts'), /parseDeskQuery\(params\.get\('desk'\)\)/);
    assert.doesNotMatch(source('components/desk/HouseFoyer.tsx'), /ILLUSTRATIVE EXAMPLE/);
    assert.match(source('components/desk/HouseFoyer.tsx'), /HouseOfferings/);
    assert.match(source('components/desk/HouseOfferings.tsx'), /offeringGroupsForInstruction/);
    assert.match(source('components/desk/HouseOfferings.tsx'), /openDesksForOffering/);
    assert.match(source('components/desk/HouseOfferings.tsx'), /\/\?desk=/);
    assert.doesNotMatch(source('components/desk/HouseFoyer.tsx'), /find\(d => d\.id === 'jesse'\)/);
    assert.match(source('lib/trading/useTradingDesk.ts'), /entryOfferingId/);
    assert.match(source('lib/house-entry.ts'), /parseOfferingQuery/);
    assert.match(source('lib/trading/useTradingDesk.ts'), /entryPhase/);
    assert.match(source('components/desk/WorkingDesk.tsx'), /entryPhase === 'foyer'/);
  });
  it('keeps the foyer reachable and the header for wayfinding, not scrolling', () => {
    const entry = source('lib/house-entry.ts');
    assert.match(entry, /clearDeskQuery/);
    assert.match(entry, /pushState/);
    const desk = source('lib/trading/useTradingDesk.ts');
    assert.match(desk, /leaveDesk/);
    assert.match(desk, /popstate/);
    assert.match(desk, /syncDeskQuery\(id, selectedOfferingId, 'push', selectedRecord \? null : intent \?\? null, selectedRecord\)/);
    assert.match(desk, /clearDeskQuery\('push'\)/);
    const room = source('components/desk/DeskRoom.tsx');
    assert.match(room, /onLeaveDesk/);
    assert.match(room, /onHome=\{onLeaveDesk\}/);
    const directory = source('components/desk/HouseDirectory.tsx');
    assert.match(directory, /The foyer/);
    assert.match(directory, /onHome/);
    assert.doesNotMatch(source('components/desk/JesseDeskSurface.tsx'), /navExtras|#venue-duplex-title|#prestocks-title/);
    assert.doesNotMatch(source('components/desk/HettyDeskSurface.tsx'), /navExtras/);
    assert.match(source('components/desk/ClosedDesk.tsx'), /returnTo/);
    assert.doesNotMatch(source('components/desk/WorkingDesk.tsx'), /switchDesk\('hetty'\)/);
  });
  it('carries a foyer instruction onto the desk ticket', () => {
    const offerings = source('components/desk/HouseOfferings.tsx');
    assert.match(offerings, /entryIntentWithInstruction/);
    assert.match(offerings, /onEnter\(deskId, offering\.offeringId, entryIntentWithInstruction\(instruction, instructionSource\)\)/);
    assert.match(source('lib/house-entry.ts'), /parseDictatedTradeIntent/);
    const desk = source('lib/trading/useTradingDesk.ts');
    assert.match(desk, /entryIntent/);
    assert.match(desk, /intent\?: EntryIntent/);
    assert.match(source('components/desk/JesseDeskSurface.tsx'), /desk\.entryIntent/);
    /* The carried instruction stays visible on the ticket while it holds. */
    assert.match(source('lib/desk/carried-note.ts'), /carriedIntentNote/);
    assert.match(source('components/desk/TradeTicket.tsx'), /carriedNote/);
    assert.match(source('components/desk/JesseTicket.tsx'), /carriedNote/);
    /* And survives a reload: side and amount ride in the desk URL. */
    const entry = source('lib/house-entry.ts');
    assert.match(entry, /parseEntryIntent/);
    assert.match(entry, /url\.searchParams\.set\('side'/);
  });
  it('hydrates Jesse’s draft from a fresh instruction with every field explicit', () => {
    const surface = source('components/desk/JesseDeskSurface.tsx');
    assert.match(surface, /side,\s*\n\s*unit: side === 'buy' \? 'USDC' : side === 'sell' \? 'scaled-token' : null,\s*\n\s*amount: entryIntent\?\.amount \?\? null/);
    assert.match(surface, /desk\.entryRecordId/);
    assert.match(surface, /entryInstructionMarks\(entryIntent, entryInstrumentId\)/);
  });
  it('renders the receiver poster immediately and reveals WebGL only after its first frame', () => {
    const desk = source('components/desk/HettyDeskSurface.tsx');
    assert.match(desk, /ReceiverShell/);
    assert.match(source('components/desk/ReceiverShell.tsx'), /DeskInstrument/);
    assert.match(source('components/desk/ReceiverShell.tsx'), /poster="\/desk-receiver\.webp"/);
    const receiver = source('components/desk/DeskInstrument.tsx');
    assert.match(receiver, /if \(eager\)/);
    assert.match(receiver, /loading="eager"/);
    assert.match(receiver, /labelRef\.current/);
    const renderer = source('lib/desk-instrument.ts');
    assert.ok(renderer.indexOf('renderer.render(scene, camera)') < renderer.indexOf('onReady?.()'));
    const poster = readFileSync(new URL('../public/desk-receiver.webp', import.meta.url));
    assert.equal(poster.toString('ascii', 8, 12), 'WEBP');
    assert.ok(poster.length < 200_000, 'receiver first paint should stay lightweight');
  });
  it('keeps finished work out of the working tray and files it in one ledger', () => {
    const board = source('components/desk/DeskBoard.tsx');
    assert.doesNotMatch(board, /IN PROGRESS|LAST PAPER|PINNED|hasDraft/);
    assert.match(board, /WATCHING/);
    assert.match(source('lib/trading/desk-documents.ts'), /state\.stage === 'saved'/);
    const ticket = source('components/desk/TradeTicket.tsx');
    assert.match(ticket, /paperOutcomeCopy/);
    assert.match(source('lib/trading/outcomes.ts'), /Filed\. Paper only\. Nothing moved\./);
    assert.doesNotMatch(ticket, />New instruction</);
    assert.match(ticket, /Start another instruction/);
    assert.match(source('components/desk/PaperLedger.tsx'), /compactPaperEntry/);
    assert.match(source('components/desk/PaperLedger.tsx'), /The archive/);
    assert.match(source('components/desk/PaperLedger.tsx'), /ledgerPreview/);
    assert.match(source('components/desk/HettyCallSession.tsx'), /watchTarget\(d\.foreground/);
    assert.match(source('lib/trading/voice-tools.ts'), /foreground\.instrumentId/);
    assert.doesNotMatch(source('components/desk/TradeTicket.tsx'), /scrollIntoView/);
    assert.match(source('components/desk/PaperHistory.tsx'), /Open this record/);
  });
  it('stamps every filed slip and turns each document state like fresh paper', () => {
    const jesseTicket = source('components/desk/JesseTicket.tsx');
    /* Filing parity: Jesse's receipt carries the same stamp furniture as
       Hetty's — a filed slip is stamped, on either desk. */
    assert.match(jesseTicket, /styles\.stamp/);
    assert.match(jesseTicket, />FILED</);
    assert.match(jesseTicket, /dataAcknowledged=\{record \? 'true' : 'false'\}/);
    /* The document lifecycle replays its landing on every view change —
       keyed surfaces remount so draft → review → receipt each settle once.
       The shell owns the surface; the desks pass their views. */
    const jesseViews = [...jesseTicket.matchAll(/view="(blank|draft|missing|receipt|review)"/g)].map(m => m[1]).sort();
    assert.deepEqual(jesseViews, ['blank', 'draft', 'draft', 'missing', 'receipt', 'review']);
    const shell = source('components/desk/RoomTicket.tsx');
    assert.match(shell, /className=\{styles\.ticketSurface\}/);
    assert.match(shell, /key=\{surfaceKey \?\? view\}/);
    const ticket = source('components/desk/TradeTicket.tsx');
    assert.match(ticket, /view=\{showBlank \? 'blank' : view\}/);
    const css = source('components/desk/WorkingDesk.module.css');
    assert.match(css, /@keyframes exchangeDocument/);
    assert.match(css, /prefers-reduced-motion: reduce\) \{ \.ticketSurface \{ animation: none; \} \}/);
  });
  it("keeps Hetty's socket lifecycle in a session the shell can remount", () => {
    const call = source('components/desk/HettyCall.tsx');
    const session = source('components/desk/HettyCallSession.tsx');
    assert.match(call, /<ConversationProvider key=\{sessionKey\}>/);
    assert.match(call, /<HettyCallSession/);
    assert.doesNotMatch(call, /useConversation\b|ConversationClientTool|startSession/);
    assert.match(session, /useConversation\(/);
    assert.match(session, /useConversationClientTool<HettyTools>/);
  });
  it('can present a quotation slip while the voice line remains connected', () => {
    const receiver = source('components/desk/DeskInstrument.tsx');
    assert.match(receiver, /setReview\(reviewing\)/);
    assert.match(source('components/desk/HettyDeskSurface.tsx'), /reviewing=\{reviewActive\}/);
    const renderer = source('lib/desk-instrument.ts');
    const stageSetter = renderer.slice(renderer.indexOf('setStage(nextStage)'), renderer.indexOf('setReview(reviewing)'));
    assert.doesNotMatch(stageSetter, /slipTarget/);
    assert.match(renderer, /slipTarget = reviewing \? 1 : 0/);
  });
  it('keeps the voice tool surface in step between the browser and the agent config', () => {
    const call = source('components/desk/HettyCallSession.tsx');
    const config = source('scripts/hetty-agent-config.mjs');
    const browserTools = [...call.matchAll(/useConversationClientTool<HettyTools>\('([a-z_]+)'/g)].map(m => m[1]);
    const configTools = [...config.matchAll(/name: '([a-z_]+)',\n\s+description:/g)].map(m => m[1]);
    assert.equal(browserTools.length, configTools.length, 'every configured tool is registered in the browser');
    for (const tool of configTools) assert.ok(browserTools.includes(tool), `${tool} missing from HettyCall`);
    assert.ok(configTools.includes('share_desk_note'), 'the desk note tool is provisioned');
    assert.match(config, /never embellish it/);
  });
  it('never surfaces a raw parse error from the ring button or the tape', () => {
    const call = source('components/desk/HettyCallSession.tsx');
    assert.match(call, /fetchJson<\{ signedUrl\?: string; conversationToken\?: string \}>\(endpoint/);
    assert.match(call, /'\/api\/hetty\/session\?transport=webrtc' : '\/api\/hetty\/session'/);
    assert.doesNotMatch(call, /await response\.json\(\)/);
    const marksHook = source('lib/trading/useReferenceMarks.ts');
    assert.match(marksHook, /fetchJson<MarksResult>\(`\/api\/desk\/\$\{deskId\}\/marks`\)/);
    const tape = source('components/desk/TickerTape.tsx');
    assert.doesNotMatch(tape, /fetchJson|fetch\(/, 'the tape consumes the shared marks fetch rather than fetching its own');
    const desk = source('lib/trading/useDeskDocuments.ts');
    assert.match(desk, /fetchJson<unknown>\(`\/api\/desk\/\$\{deskId\}\/quote/);
    const proxy = source('proxy.ts');
    assert.match(proxy, /not_found/);
    assert.match(source('lib/trading/marks-cache.ts'), /X-Marks-Stale/);
  });
  it('keeps the receiver down until a real voice connection exists', () => {
    const call = source('components/desk/HettyCallSession.tsx');
    assert.match(call, /onLiveChange\(live\)/);
    assert.doesNotMatch(call, /onLiveChange\(live \|\| connecting\)/);
    const desk = source('components/desk/HettyDeskSurface.tsx');
    const stage = desk.slice(desk.indexOf('const instrumentStage'), desk.indexOf('const instrumentLabel'));
    assert.doesNotMatch(stage, /loading/);
  });
  it('routes open desks through dedicated surfaces without replacing the homepage', () => {
    const desk = source('components/desk/WorkingDesk.tsx');
    assert.match(desk, /HettyDeskSurface/);
    assert.match(desk, /JesseDeskSurface/);
    assert.match(desk, /ClosedDesk/);
    assert.match(source('app/page.tsx'), /WorkingDesk/);
  });
  it('retires marketplace distribution without intercepting quote or webhook infrastructure', () => {
    for (const path of ['/api/agents', '/api/agents/', '/api/agents/general_helper', '/api/sdk/register', '/api/ratings']) assert.equal(isRetiredMarketplaceApi(path), true);
    for (const path of ['/api/stocks/quote', '/api/webhooks/elevenlabs', '/api/payments/settle', '/api/agentship']) assert.equal(isRetiredMarketplaceApi(path), false);
    assert.match(source('proxy.ts'), /isRetiredMarketplaceApi/);
    assert.match(source('proxy.ts'), /'\/api\/webhooks\/elevenlabs'/);
  });
  it('aligns metadata, manifest, and error copy without fabricated call state', () => {
    assert.match(source('app/layout.tsx'), /HOUSE.title/);
    const manifest = JSON.parse(source('public/manifest.json'));
    assert.equal(manifest.start_url, '/');
    assert.equal(manifest.name, HOUSE.title);
    assert.doesNotMatch(source('app/error.tsx'), /Mascot|paged|crackled|Ring again/);
  });
});
