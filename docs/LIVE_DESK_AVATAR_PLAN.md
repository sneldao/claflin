# Live Desk Avatar Plan — Stocks Maxxing

> **Status:** Phase A landed (`72552fc`, 2026-11-17); Phase B engineering is
> complete — token minting, host publish, observer mode, presence, session
> caps, and the broker's line on the wire. The ElevenLabs adapter chain is
> verified live against production (session token mints, `getRoom()` returns
> the agent's room, a live agent audio track exists). Still unproven: the
> republish into our room and a listener hearing it — that needs LiveKit
> credentials and two browsers.
> **2026-12-02:** hearing test **passed 2026-11-28** (two browsers, host republish → observer hears; production flip done — see the hearing-test log below). `LIVEKIT_*` live in `/opt/claflin/.env.hetzner` + Vercel prod config. The critical path is now Phases 0 (coin), C (marathon, build-in-public) and D (traction); Ship ($50) upgrade still required before the marathon.
> **3 Dec sequencing — superseded 4 Dec.** The secondary-and-conditional framing is replaced: **Stocks Maxxing is committed as a marathon launch event** (see ROADMAP.md, decision 2026-12-04). The coin launches at the marathon, not before it — the event is the distribution. The two unblockers are this week's decisions: the LiveKit Ship ($50) upgrade and the coin-flywheel choice. The 5–6 Dec weekend is the rehearsal-and-evidence window: the §4a liquidity observation, build-in-public momentum, and — if both unblockers land in time — a no-coin format rehearsal that spends nothing but attention. For a no-spend rehearsal, open Hetty's ticket, request a paper sell estimate, and read back the venue, size, timestamp and simulation label. Use the Reactive proof only to explain what bounded authority *would* add. For Phase D, retain a Base mainnet transaction link, UTC date and qualifying action per actual participant action; deduplicate hashes and keep paper filings, operator tests, views and Reactive callbacks out of the traction count. The rehearsal is product evidence, not traction.
> This doc tracks the experiment; checkboxes are the source of truth for
> progress.
> Phases A–D here are sprint-local to this experiment (unrelated to the
> desk-slip stages in [Product](PRODUCT.md) or Halley's slip UX phases).

Deadline: **Dec 12, 2026, 11:59pm UTC** per the Official Rules and Quest page
(Base's 5 Nov announcement said 5 Dec; the period was extended). Treat **5 Dec
as the internal launch/submit date** and 12 Dec as the hard edge — confirm with
the partner support group.
Judging: 50% traction verified onchain · 25% product · 25% build in public.
Prizes: $50k Base tracks · $48k partner prizes · $6k community-voted
build-in-public award.
Launch partner: **Feel.cash** (partner prizes stack with the track prize; a
submission may win both a Track prize and a Partner Track prize — Official
Rules §8).

## The bet

Paper trading has no stakes and hasn't landed. The experiment: a real coin
on Feel.cash (paired against a tokenized stock on Base), plus the thing no
one else ships — **an AI broker with a body, live in the room, who drives
what's on screen**: camera moves, board highlights, premium-vs-stock
visuals fired by the same client tools that already run the desk.

The stream is the community primitive, not marketing. The room has market
hours; when the desk closes it's gone — ephemeral by design, no VOD, no
media servers.

Track: **Meme and Community Economies** (Feel.cash is a partner there).
Secondary option: Agentic Stock Finance if the broadcast agent does
something genuinely novel — do not split focus.

## Lay of the land — 2026-11-28

Research pass (Tavily, 28 Nov 2026) against the Quest page, Official Rules,
Feel.cash, the live competitor set, and streaming-token performance data. These
findings reshape the sprint; the plan below is updated to match.

**1. The deadline is Dec 12, not Dec 5.** Official Rules §2 and the Quest page
both read "November 5, 2026 and ends December 12, 2026"; the FAQ asks for the X
post and Submission Form by 11:59pm UTC on 12 Dec. Base's 5 Nov announcement
said 5 Dec. Plan for 12 Dec, launch on 5 Dec.

**2. Traction is half the score and it must be onchain.** 50% verified onchain
usage / 25% product / 25% build-in-public. The avatar room is the 25%. A
beautiful broadcast with no holders and no onchain actions cannot place.

**3. The streaming-token model decays on its own.** Pump.fun livestream data
(Nov 2026): ~20% of streamer coins down >90% from peak, 34% down 70–90%, 23%
down 50–70%; only 11 ever crossed $5M; analysts name the structural cause as
value that exists only while the stream is live plus creator fees paid on
turnover, not on holders. **A marathon without a post-stream flywheel is the
known failure mode.**

**4. Feel.cash already supplies the flywheel.** Launch a coin paired with a
stock on Base / Robinhood Chain / Solana / Arc; creator fees are paid in cash;
holders can earn the tokenized stock (their `Karp.fm` / PLTR example). Adopt
that instead of inventing tokenomics — and it is a partner prize, not a
separate programme.

**5. The competitive set is crowded on "coin + stock pair", empty on "embodied
broker".** Live now: Stonks Exchange (stock-paired launchpad, Aerodrome
Slipstream pools, creator fee share), iStonks (iMessage front end), Basemate
(chat agent), BaseStonk, Stockify, BaseBario, Bankr (DM-based agent trading
B20 / Robinhood / xStocks). Nobody ships a live broker with a body driving a
room. That is the whitespace, and also the reason it may not get traction: no
proven demand yet.

**6. Photoreal got cheap.** Simli is ~$0.009–0.01/min (a 12h marathon ≈ $7),
Anam $0.11–0.16/min, HeyGen $0.08–0.19/min. The earlier "photoreal is out of
scope on cost" decision was correct for HeyGen/Tavus entry tiers but is no
longer true across the market. Revisit only after the hearing test.

**7. Eligibility is an asset, not a blocker.** The FAQ excludes "projects that
enable trading for US users". Claflin is already non-US by design (Coinbase B20
non-US; Jesse excludes US persons). Say so explicitly in the submission rather
than leaving a judge to infer it.

**8. Multi-track entry is conditional.** Official Rules §5: one Submission per
Track, and one project may enter more than one Track **only if the Quest page
allows it**; it can then win in only one Track. Ask the partner group before
writing two entries.

## Research pass 3 — 2026-11-28 (frontier techniques, Tavily deep search)

Eight advanced queries on the voice-broadcast stack, the contest, and launch
craft. What changes the sprint:

**1. Latency is the wow budget, and it is perceptual, not absolute.** 2026
avatar-livestream guidance puts the bar at: perceived response-start near
**200 ms**, hard ceiling ~**1.5 s** from user-stop to visible/audible agent
start. Everything else (captions, lamp, camera) is judged against that number.
Measure end-to-end on the desk (ring → first agent audio heard by an observer)
and log it per build — it is the sprint's primary UX metric.

**2. Turn-taking defaults (LiveKit Agents, 2026).** STT endpointing is the
best default; model-based detection wins only where sub-second matters; VAD-only
adds latency. Barge-in: combine VAD with endpointing, and `mode: "adaptive"`
uses an acoustic model to tell real interruptions from backchannels. ElevenLabs
ConvAI owns this loop for us — do not reimplement it in the sprint; note it for
the post-submission local stack (Phase: self-host), where we choose the detector
deliberately.

**3. Two known livekit-client pitfalls sit exactly on our republish path.**
(a) A track retained across rooms loses its audio processor on
`disconnect({ stopTracks: false })` — re-call `setProcessor` after republish.
(b) Open issue client-sdk-js#1778: `RemoteTrackPublication` can show correct
metadata with the wrong `MediaStream` content after a cross-room republish.
Consequence: the hearing test must verify **actual audio signal** (analyser RMS
on the observer's track), never just track presence — which is what the test
does.

**4. Self-host vs Cloud, 2026 numbers.** OSS LiveKit server is v1.13.7
(Apache-2.0, same SFU as Cloud). Cloud Ship starts at $50/mo and meters agent
minutes ($0.01) and third-party egress separately; self-host pays only the box
(CX22-class is plenty for audio at 50 listeners) plus TURN. Decision unchanged:
Cloud Ship for the sprint, self-host after submission on a fresh box.

**5. xStocks mechanics (judges will know these).** Coinbase tokenized stocks on
Base are B20 tokens (native precompiles, not an ERC-20 contract), 1:1-backed by
shares bought by authorized participants, 24/7 trading, dividends rebasing
into the token, live since 24 Aug 2026, ~$5B cumulative volume across 50+ tickers
with >75% trading after hours. Eligible non-US only — the FAQ exclusion is
satisfied by design, and the submission should say so in one line.

**6. Contest read (Nov 2026 press).** Base's own framing: "rewards real
onchain usage over polished product" — matches the 50/25/25 weights. Launch
playbooks that work in 2026: a 12–24 h coordinated push (announcement + clips +
behind-the-scenes in the same window), short vertical clips over long streams,
and retention mechanics that give holders a reason to stay after the stream
ends (Feel.cash holder stock rewards are exactly this).

**7. Machine-readable is now table stakes for agent-facing products** (and for
the Agentic Stock Finance track): ship `/llms.txt` + `GET /api/desk/manifest`
(describing the JSON API, the `{v:1}` broadcast wire contract, roles and
budgets). Done 2026-11-28 — see "Machine-readable surface" in OPERATIONS.md.

## Research pass 4 — 2026-11-28: what a fal API key unlocks for this sprint

fal.ai in Nov 2026: one key reaches 1,000+ hosted models (image: FLUX / Nano
Banana 2 & Pro / GPT Image 2; video: Wan 2.6, Seedance 2.0 fast, Kling 3.0,
Veo 3.1, MiniMax H3 Max, Happy Horse 1.1; audio/TTS incl. Kokoro; 3D: SAM-3D;
real-time world models over WebRTC on dedicated H100 via **WMA** —
StreamDiffusionV2 live video restyle, Moshi full-duplex voice). Billing is
pay-per-use: per-second video / per-image / per-megapixel, **queue time and
server errors free**, no subscription, spend limits + off-peak batching.
Reference prices: H3 Max lip-sync $0.05/s 480p · $0.08/s 768p · $0.16/s 1080p
(a 5 s 768p clip ≈ $0.40); TTS from $0.02/1k chars; Nano Banana 2 $0.08/img,
Pro $0.15/img; SAM-3D $0.02/gen (GLB + PLY).

Mapped to Claflin (cost-ordered, gated on the hearing test for anything live):

| Use | fal model | Cost guide | Sprint slot |
| --- | --- | --- | --- |
| X / build-in-public short clips of Hetty & the tape (25% of the score; short video + founder-led content is what performs in 2026) | Wan 2.6 / Seedance 2.0 fast i2v from scene renders | ~$0.40 per 5 s @768p | **Now** — does not touch the live path |
| Submission Loom b-roll: camera moves over the 3D desk, market-weather inserts | Wan 2.6 i2v | ~$5–20 per minute of b-roll | Now (submission mechanics require the Loom) |
| Lipsynced Hetty portrait for the Loom intro + **late-joiner recaps** (republished marathon audio → portrait video; solves mid-sentence catch-up) | `minimax/h3-max/lip-sync/image-to-video`, Happy Horse 1.1 for native-audio clips | $0.08–0.16/s | Loom now; recaps after hearing test |
| Feel.cash coin art: cover/thumbnail with a consistent character via reference images (≤5 people / 14 refs) | Nano Banana Pro / GPT Image 2 edit | $0.15/img | Phase 0 coin launch |
| Desk props from concept art straight into three.js | SAM-3D objects → GLB | $0.02/gen | Scene richness, any time |
| Real-time photoreal avatar over WebRTC (the Simli alternative) | fal WMA (StreamDiffusionV2) on dedicated H100 | GPU-hour rate, not per-second | **Post-submission only** — realtime path must not risk the sprint |

Rules: key lives server-side only (`FAL_KEY`, never `NEXT_PUBLIC_*` — same
whitelist trap as LiveKit); generation runs as scripts/queue jobs with spend
limits, outputs land in `public/` or the promo pipeline; fal TTS is *not* the
live voice (ElevenLabs ConvAI owns that) — fal voice is for offline readbacks
only.

**Executed 2026-11-28** (key in `.env.local` as `FAL_KEY`, gitignored;
placeholders in both example env files; runner: `scripts/fal-gen.mjs`
`<model_id> <payload> <out>` → queue submit + poll + download into
`generated-media/`, itself gitignored — originals move to the media bucket).
First batch, ~$3–5 total:

| file | model | notes |
| --- | --- | --- |
| `hetty_portrait.png` | nano-banana-pro | photoreal reference portrait (brand anchor) |
| `hetty_stylized.png` | nano-banana-pro edit | animated-film restyle — **use this for motion** |
| `coin_cover.png` | nano-banana-pro (ref: portrait) | 1:1 coin art, CLAFLIN rim + ticker tape |
| `hetty_vertical.png` | nano-banana-pro (ref: stylized) | 9:16 X key art |
| `hetty_line.mp3` | `fal-ai/elevenlabs/tts/eleven-v3` (voice 21m00Tcm4TlvDq8ikWAM) | Hetty's opening line, her actual voice |
| `hetty_intro_5s.mp4` | `bytedance/seedance-2.0/fast/image-to-video` | 5 s 720p motion clip |
| `hetty_talking.mp4` | `fal-ai/sync-lipsync/v3/image-to-video` | stylized portrait + her voice line, lipsynced |
| `hetty_vertical_5s.mp4` | seedance fast i2v | 9:16 vertical clip |

Pipeline lessons: (1) animating a **photoreal face trips fal's content
policy** — motion/lipsync must run on the stylized character (also matches the
VRM scene); (2) "no billing definition" means the model id is wrong — list
priced ids via `GET /api/models?limit=200&page=N` with the key; (3) Kling
lipsync wants a `video_url`, use `sync-lipsync/v3/image-to-video` for
still+audio; (4) chain fal-hosted URLs (image → video → audio) so no local
upload is needed.

**Round 2 (2026-11-28, brand + research-aligned):** `base_square_5s.mp4`
(Base-Square key art animated — hackathon iconography), `cashtag_nvda.png` +
`cashtag_nvda_5s.mp4` (cashtag + green number clip — the X-algo "one number"
format), `hetty_tape_line.mp3` + `hetty_talking_tape.mp4` ("word of the trade:
the tape" lipsynced in her voice — explainer format from the calendar),
`hetty_169_keyart.png` + `hetty_169_intro_5s.mp4` (16:9 Loom intro, candlestick
wall behind the desk). All motion/lipsync on the stylized character per the
content-policy lesson.

## Research pass 5 — 2026-11-28: theme, iconography, and the sponsor map

**The theme.** Stocks Maxxing celebrates "the next generation of tokenized
stock products on Base" — the meme layer is the *maxxing* lineage
(looksmaxxing → number-go-up self-optimization): broker/pit imagery, ticker
tape, bulls and bears, candlesticks, cashtags. Base's own iconography is **The
Square — white on Base Blue #0000FF** (brand kit at github.com/base/brand-kit);
the quest page pairs it with price-ticker visuals. Claflin's
office-above-the-pit + brass banker's lamp + ticker tape is already native to
this iconography; generated key art now includes a Base-Square variant
(`generated-media/base_square_keyart.png`). Posts should carry cashtag-style
tickers ($NVDAc, $SPYX) — X renders cashtags natively in 2026.

**Judging (Base's own X post + rules):** 50% traction = real usage **verified
onchain** · 25% product = utility, creativity, execution · 25% build-in-public
— and the $6k build-in-public winner is **community-voted**: "share your
journey on X throughout the season and tag @buildonbase."

**Sponsor / retweet map (who amplifies what):**

| Account | Amplifies | How we align |
| --- | --- | --- |
| @buildonbase, @base | Build-in-public journey posts tagging @buildonbase; quest announcements | Insight-first posts, link in the reply, specific numbers (X's 2026 algo: numbers lift reply rate ~1.21×; tight-constraint questions drive replies; video > image; no engagement bait) |
| @Stonks_Exchange | Coins launched on Stonks Exchange **paired with Coinbase tokenized stocks only**, with holder rewards — **$25K bounty: $15K matching holder rewards 1:1 + $10K** more | Our Feel.cash coin + holder stock rewards is exactly their thesis; tag them at launch |
| @feeldotcash (Feel.cash) | "Where stocks meet internet culture" — stock-paired coins, 24/7 trading | Direct launch partner; tag at coin launch and marathon |
| @o1_exchange | Stock-linked products on o1 Terminal (already quoted Base's announcement) | Agent-trading angle; our `/api/desk/manifest` + ConvAI mint is the machine-readable hook |
| @bankrbot (Bankr) | Agents that trade tokenized stocks via X commands | Agentic Stock Finance track; our agent-facing API maps to their flows |
| @clanker / clanker.world, Hydropump (Hydrex), Sento, BaseStonk, @xStocksFi | Launchpad/agent ecosystem content | Secondary tags at launch; don't over-tag (2–3 relevant accounts per post). **Update 2026-11-28:** Clanker and Sento joined as official partners mid-season (@buildonbase, Nov 24) — Clanker's partner prizes are **$1,750 best stock meme + $1,750 best onchain programmable stock market**, i.e. meme/programmatic categories, not a stock-paired launch track |

**Retweet-worthy checklist per post:** one clear idea in the first line ·
video clip attached (our fal pipeline) · a number (holders, minutes, volume) ·
link in the reply, not the main tweet · tag @buildonbase + one partner ·
Base-blue square or ticker visual as the thumbnail · non-US framing where
relevant · no "vote for us" bait (community-vote prize is earned by journey
posts, not asks).

## Research pass 6 — 2026-11-28: in-app image/video patterns, viral hooks, engagement loops

Sources: 8 Tavily deep queries on 2026 in-app media patterns.

**What's emergent in 2026:**
- **Interactive/branching video for onboarding** (hotspots, choose-your-path,
  in-video checks) beats passive tours — demos where the user explores, and
  flows that adapt to role/experience.
- **Personalized share cards are the top viral hook** (Wrapped-style): one
  genuine share beats ten invite prompts; K-factor math favors short cycle
  time and shareable *moments*, not prompts. AI recap videos ("2026 in
  numbers" — never the trademarked name) are now cheap to produce and are
  "a conversation starter."
- **Mobile short-form rules:** >75% of video views are mobile, ~85% muted →
  captions/on-screen text are mandatory; sweet spot 21–34 s (Reels 15–30 s);
  <90 s holds ~50% retention; first line of caption is the feed hook; feeds
  preload the next 2–3 clips ("look-ahead") but that costs bandwidth — cap it
  on mobile data.
- **Social proof / live activity in fintech:** presence indicators and
  *verified-live* activity (Robinhood Social shows onchain-verified trades as
  they happen; tickers in posts open positions) build trust at the decision
  point — for us, onchain-verifiable paper records and the live room presence
  are exactly this.
- **Async video with a thumbnail** (Loom-style) in notifications/email drives
  return opens; fintech push works best as **open loops** (expiring offers,
  "tap to reveal"), not closed messages.
- **Gamification that fits finance:** progress indicators ("Step 2 of 4"),
  first-transaction celebration, streaks — subtle, never casino-like.

**Applied to Claflin (desktop + mobile):**

*Viral hooks:*
1. **Auto-generated share card per filed paper record** — ✅ BUILT
   2026-11-28: `POST /api/desk/share-card` (fal nano-banana-pro, server-side
   `FAL_KEY`, rate-limited, prompt logged) + **Share card** button on every
   record in the archive; opens a prefilled X post with the card, the desk
   link and `#StocksMaxxing @buildonbase`. Test render:
   `generated-media/sharecard_test.png` (cashtag + side/amount → output +
   "SIMULATION, NOT A POSITION" + Base square + ticker tape + Hetty).
2. Audience **Post button** (shipped) — the broadcast link as a shareable moment.
3. **Season recap video** for the Loom/submission: tape + marks + lipsynced
   Hetty recap via fal ("the desk's 2026 in numbers") — the conversation-starter
   artifact judges can watch in 60 s.

*Engagement loops:*
4. **Guided in-scene onboarding tour** with hotspots (the room already has
   `walk_room`/`move_to`) — interactive tour instead of a passive video;
   progress indicator on the ticket ("step 2 of 4" pattern).
5. **Presence as social proof:** foyer lamp + listener count (shipped), plus a
   "tape" strip of recent broadcasts; paper records are onchain-verifiable —
   the judges' 50% traction hook lives here too.
6. **First-filing celebration** (commemorative desk slip exists) + holder-count
   milestones triggering broker call-outs during the marathon (Phase C).
7. **Push/email with video thumbnail** for "the desk is live" — an open loop
   ("the room closes at …"), thumbnail from the fal pipeline.
8. Mobile media rules for any in-app feed: muted autoplay + burned captions
   (we have both), 15–30 s clips, look-ahead preload capped on cellular,
   thumb-zone actions, reduced-motion respected (already in the scene contract).

## Architecture (target)

```
Host browser (broadcast session)
  ├─ ElevenLabs ConvAI session (existing /api/hetty/session pattern)
  ├─ VRM avatar in night-desk-scene.ts, lip-synced client-side
  ├─ scene-drive client tools → NightDeskSceneController
  └─ LiveKit publish: voice audio track + data channel (scene state)

LiveKit Cloud room (ephemeral, "market hours" only)
  └─ Observer browsers: subscribe audio + data channel,
     render the SAME scene locally — stream state, not video
```

Key principle: **don't stream video of the room — stream the room's
state.** Every observer's browser renders the scene; only the broker's
voice is real media. Cheap egress, the room is real for everyone.

Upgrade path preserved: a photoreal avatar (Anam/Simli, audio-passthrough
mode) can later join the same LiveKit room as a participant — no
re-architecture.

## Phase 0 — Coin & contest setup

- [ ] Check the live Feel.cash launch form: which stock pairings are
      actually available **on Base** (AAPLc, NVDAc, AMZNc confirmed in
      docs; GME appears Robinhood Chain only — verify)
      — *2026-11-28: Feel.cash now launches stock-paired coins on Base,
      Robinhood Chain, Solana and Arc from one app; creator fees pay in cash
      and holders can earn the paired tokenized stock. Confirm the Base
      pairing list in the live form before choosing.*
- [ ] Pick the stock on community meme-energy, not fundamentals
- [ ] Launch the coin on Feel.cash (choose pairing, Trade Feeling curve,
      opening FDV ~$10k, dev buy decision) — **gated on Phase A avatar**
      **and on the Phase B hearing test**
- [ ] Apply to Stocks Maxxing selecting Feel.cash as launch partner
- [ ] Decide marathon rules: desk hours, holder-count milestones
      ("every N holders keeps the desk open another hour")
- [x] Confirm submission mechanics — *2026-11-28, re-verified on the live Quest
      page (base.org/stocksmaxxing): window Nov 5 → **Dec 12**, tracks Meme and
      Community Economies ($61k, 9 partners incl. Feel.cash / Stonks Exchange /
      o1), Agentic Stock Finance ($21k), Programmable Stock Markets ($23k).
      Submission = the Google Form behind the Quest page's **Apply Now**
      button (base.org/stocksmaxxing)
      **plus** a Loom demo posted on X tagging @buildonbase (Rules). Still open
      at submit time: Track(s) entered, whether one project may enter two Tracks
      (Rules §5), the actual X post + Loom

## Spike S1 — Agent audio out of the host browser ✅ RESOLVED

Verified against `@elevenlabs/react@1.19.1` / `@elevenlabs/client@1.30.0`
in node_modules:

- [x] `connectionType: "webrtc"` is a supported session config option —
      the ConvAI session then runs over a `livekit-client` `Room`
      (`utils/WebRTCConnection`, `getRoom(): Room` is public)
- [x] The agent's voice arrives as a `RemoteAudioTrack`; its
      `mediaStreamTrack` can be republished into our own LiveKit room —
      **no decode/re-encode, no tab capture, no TTS re-synthesis**
- [x] `onConversationCreated` lifecycle callback yields the
      `Conversation`; `connection` is `protected` (compile-time only) —
      reachable at runtime, note as off-label API use in code comments
- [x] Bonus: `onAudioAlignment` / `onAudioAlignmentPlayback` callbacks
      expose character-alignment timing — the lip-sync source for the
      VRM avatar, relayable over our data channel to observers
- [x] `useConversation` does NOT expose the room or a MediaStream —
      `getOutputVolume`/frequency data only. WebRTC mode is required.

Implication: **ElevenLabs is already our transport.** We forward the
agent's track rather than reconstruct audio. Phase B host publish is
`localParticipant.publishTrack(agentMediaStreamTrack)` — the cheapest
possible fan-out.

Session route note: the existing `/api/*/session` routes issue tokens
for the websocket path — check whether the webrtc path needs a
different token type (conversation token) when wiring the broadcast
session.

## Phase A — The broker gets a body

In-scene VRM avatar (not a photoreal overlay): Deco-stylized, fits the
house, $0/min, and can *walk to the evidence board* — a video head can't.

- [x] Choose VRM model + rig (viseme/ARKit blendshapes required) — Eugenia (Polygonal Mind, CC0, VRM 0.x) at `public/avatars/hetty.vrm`
- [x] Integrate `@pixiv/three-vrm` into
      `lib/night-desk-scene.ts` — avatar placed at the desk (dynamic import, payload budget untouched)
- [x] Lip sync: `onAudioAlignmentPlayback` timing → viseme map on the VRM
      blendshapes (`lib/desk/avatar-mouth.ts` + `lib/night-desk-avatar.ts`); volume fallback via `getOutputVolume`
- [x] Idle/talk gesture set; avatar anchor point added to scene anchors
- [x] New client tools on Hetty's broadcast session, following the
      `useConversationClientTool` pattern in
      `components/desk/HettyCallSession.tsx`:
      - [x] `move_to(view)` → `controller.setView()`
      - [x] `walk_room(progress)` → `controller.setTour()`
      - [x] `show_premium()` → premium-vs-stock chart focus + readout
      - [x] `highlight_mark(symbol)` → board/lamp aim at a pinned mark
- [x] Broker prompt update: commentary persona, **reads the market,
      never advises** — no "buy" language, consistent with existing
      voice-can't-sign policy (`scripts/hetty-agent-config.mjs`)

## Phase B — The house goes live

*2026-11-28 status: provisioning done, two integration bugs found and fixed,
**hearing test PASSED** (two browsers, host republish → observer hears) — see
"Hearing test log" below. Next: flip `NEXT_PUBLIC_HETTY_BROADCAST=true` in
production, then the Feel.cash coin launch and marathon dry run.*

- [x] LiveKit Cloud account + room model (project `nuncio`, Build plan —
      2/5,000 participant-min used; Ship upgrade still required before the
      marathon)
- [x] `app/api/hetty/livekit-token` — issue observer/publisher tokens,
      mirroring the existing `session` routes (keys server-side)
      - `{ role: "host" }` → fresh `hetty-<uuid>` room, publish + data
      - `{ role: "observer", room }` → that room, **subscribe-only in the
        signed grant** (a modified observer page still can't publish)
      - missing role is an observer; an unknown role is 400, never publish
      - host rooms are always freshly minted, so a stale link can't be
        revived into a live microphone
      - awaits `LIVEKIT_URL` / `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET`;
        documented in `.env.local.example`, 503 while unset
- [x] Host mode: start ConvAI with `connectionType: "webrtc"`, reach
      `connection.getRoom()`, republish the agent's
      `RemoteAudioTrack.mediaStreamTrack` into our LiveKit room +
      data channel messages for scene state (view, tour progress,
      stage, transcript lines, premium value, audio alignment)
      - `?transport=webrtc` on `/api/hetty/session` mints a conversation
        token (the SDK refuses a signed URL with WebRTC); WebSocket stays
        the default and unchanged
      - `lib/hetty/broadcast.ts` is the only module that reads the
        `protected` connection — the plan's "wrap it in one adapter"
      - the house room is joined **before** `startSession` so the greeting
        is not lost; the host microphone is never published, only the
        agent's track
      - `lib/hetty/broadcast-state.ts` is the versioned, size-capped wire
        format; observers drop unknown versions rather than guess
      - behind `NEXT_PUBLIC_HETTY_BROADCAST=true`; with the flag off the
        line is byte-for-byte the old WebSocket path
      - `{v:1,t:'line'}` carries the broker's spoken line, agent speech
        only — no role field exists, so the caller's words structurally
        cannot cross; bounded at 600 chars, oversized/empty refused
      - hearing test **passed 2026-11-28**: republish into the own room +
        a listener hearing it, verified in two browsers (see the log)
- [x] Observer mode: join room, subscribe audio, apply data-channel
      state to a locally-rendered scene; read-only — no client tools
      - `lib/hetty/observe.ts` joins with the subscribe-only token and
        attaches the broker's track to a hidden sink; it has no publish
        call, no microphone and no local participant at all
      - `sceneDriveFor` inverts the wire format onto the **same**
        scene-drive bus the host uses, so camera moves, overlays and the
        avatar mouth are driven by one path in both rooms
      - `components/desk/DeskAudience.tsx` is the door: it appears only
        for a `?room=` name the server would accept, and it never joins
        on page load — Listen is the gesture that unlocks audio
      - the host sees `DeskAudienceShare` under the line: the link plus
        the room's own participant count ("3 listening"), not an estimate
      - the door reads the same scene-drive bus: the broker's line lands
        as a caption strip (readable muted or autoplay-blocked), the live
        listener count sits in the copy, and the lamp swells with her
        voice — driven by the wire's activity level, not the audio element
      - the room hears her too: `speech-activity` lifts the desk lamp's
        intensity and bulb in the scene itself — fast attack, slow cool,
        deadbanded to zero — so her voice warms the room for the host
        and every listener identically, with no new wire traffic
      - a host leaving an occupied room ends the show: the door finishes
        on the `hetty-host-*` identity departing, so nobody sits "live"
        in a room whose broker already left
      - still owed: a live hearing test between two real browsers, and
        a last-utterance catch-up for listeners who join mid-sentence
- [x] "The desk is open" presence: house lamp/live indicator on `/`,
      desk-hours schedule surfaced in the foyer
      - `GET /api/hetty/presence` answers from LiveKit's own admin
        surface: a room counts as a broadcast only when a `hetty-host-*`
        participant is in it — a stale link someone still has open never
        lights the lamp
      - three states stay distinct end-to-end: `open` (room + listener
        count), `closed` (the list was read), `unknown` (LiveKit could
        not be asked) — only `open` renders
      - `useDeskPresence` polls while the page is up; the foyer hero
        carries the lit line with a Listen-in link, and the wire-hours
        strip shows the desk's state beside the venues
      - `lib/hetty/desk-hours.ts` is the posted-hours list; the foyer's
        closed state names the next sitting when one is scheduled
- [x] Session limits: max session length, observer cap, graceful close
      - `HETTY_BROADCAST_MAX_MS` (env `NEXT_PUBLIC_HETTY_BROADCAST_MAX_MINUTES`,
        default 6h) ends the call the deliberate way — observers hear
        'closed', not a vanished room
      - `HETTY_OBSERVER_CAP` (default 48) is enforced at the mint, read
        from the room's own roster — the cap counts listeners, not the host
      - an observer joins only a room that exists **with a host in it**
        (`room_not_open` otherwise); a second host ring while a broadcast
        is live is refused (`session_active`) — the house has one voice
      - the admin reads are advisory: an unreachable room list never
        locks listeners out of a working room, and never blocks a host
      - `close(reason)` publishes the terminal state on the reliable
        data channel **before** disconnecting — 'closed' is the desk
        saying so, 'disconnected' is the line going out from under it,
        and the observer's bar says which

### Hearing test log — 2026-11-28 (**PASSED**)

Environment: dev server `localhost:3100` with `NEXT_PUBLIC_HETTY_BROADCAST=true`,
LiveKit project `nuncio` (keys verified: `ListRooms` 200), ElevenLabs
**Creator** account (agent `agent_1901m8h5dzg0e80bmyry1q91s0kz`, recreated via
`scripts/create-hetty-agent.mjs`; sprint key `ELEVENLABS_API_KEY_CREATOR`).

Integration bugs found by the test (both fixed 2026-11-28):

1. **CSP blocked the house room.** `next.config.js` `connect-src` had no
   LiveKit origin, so the host's `wss://nuncio-*.livekit.cloud` connect was
   refused and the ring silently fell back to WebSocket (no audience link).
   Added `wss://*.livekit.cloud https://*.livekit.cloud`. The ElevenLabs agent
   room uses `wss://livekit.rtc.elevenlabs.io` — covered by the existing
   `wss://*.elevenlabs.io` wildcard.
2. **The API proxy 404'd the Phase B routes.** `proxy.ts` (Next 16 middleware)
   has a hardcoded route allowlist; `/api/hetty/livekit-token` and
   `/api/hetty/presence` were missing. Added.

Also fixed: mic permission is now **pre-flighted inside the ring gesture**
(`getUserMedia` probe at the top of `ring()`), so the browser asks on the
click instead of failing mid-session; a refusal ends the ring before a room is
opened. (The one-time browser prompt is unavoidable; what changed is *when* it
appears and that the failure is clean.)

Observed working: ring → host joins `hetty-<uuid>` room → ConvAI webrtc session
connects (`/api/hetty/session?transport=webrtc` mints a conversation token) →
Hetty speaks her opening (captions + `CONNECTED`) → `/api/hetty/presence`
reports `open` with the room; agent-room and house-room signal sockets stay up
(verified 240 s stable when the host tab is foregrounded).

**Result 2026-11-28: PASSED** — two-browser test (host republish → observer
hears Hetty's voice in the house room). The critical path is cleared; the next
step after the in-window Dev3pack feature (risk receipt, shipped) is flipping
`NEXT_PUBLIC_HETTY_BROADCAST=true` in production. Standing lesson for the
marathon: the host tab must stay foregrounded (hiding it hangs up the call by
design — mic privacy), or the session watchdog must be made background-proof.

**Production flip 2026-11-28 20:50 UTC: DONE and verified live.** VPS:
`LIVEKIT_*` + `ELEVENLABS_*_CREATOR` + `NEXT_PUBLIC_HETTY_BROADCAST=true` in
`/opt/claflin/.env.hetzner`, PM2 whitelist synced (the Creator keys were
missing from the whitelist — prod would have fallen back to the exhausted Pro
key), `pm2 restart claflin --update-env`, fresh `make deploy`. Vercel:
`NEXT_PUBLIC_HETTY_BROADCAST=true` as a Production **Config** env var
(Secret type rejects `NEXT_PUBLIC_` keys) + redeploy of main (`95e7c64`
Ready). Prod hearing test: ring on `claflin.trustfall.xyz/?desk=hetty&view=room`
→ room `hetty-<uuid>` open, `presence` → `{"state":"open"}`; observer tab in a
**separate task space** (same-space tabs background the host and the room dies
— keep host and observer in different spaces/windows) clicked LISTEN →
`listening: 1`, live `MediaStreamTrack` (`readyState: "live"`, unmuted, playing)
+ broker lines streaming over the data channel. Room closed after the test.

## Broadcast transport — cost, free tiers, and self-hosting

The architecture is already the cheapest shape available: **only the broker's
voice is media; everything else is state on a data channel.** Observers are
listen-only, so egress is audio-only (Opus ≈ 32 kbps ≈ 14 MB per listener-hour).
A 12-hour marathon with 50 listeners moves ~8.6 GB — nothing.

The cost driver is **participant-minutes**, not bandwidth. A 12h room with a
host and 10 listeners is 720 × 11 = **7,920 participant-minutes**.

| Option | Cost at this scale | Notes |
|---|---|---|
| **LiveKit Cloud — Build** | $0 | 5,000 WebRTC min, 100 concurrent, **hard cap**. A marathon exceeds it mid-room. |
| **LiveKit Cloud — Ship** | **$50/mo** | 150,000 min, 1,000 concurrent, then $0.0005/min. Covers the marathon ~19×. **Sprint default.** |
| **LiveKit OSS, self-hosted** | €5–15/mo VPS | Apache-2.0, same SFU. CPU-bound; ~200 concurrent on a modest box for audio. No per-minute fee. |
| **Cloudflare Realtime (SFU/TURN)** | ~$0 | $0.05/GB egress, first 1,000 GB/mo free. Billed on traffic, not minutes — audio-only at this scale is effectively free. Requires swapping the client SDK. |
| **Daily** | ~$0 | 10,000 free participant-min/mo (the marathon fits); audio-only $0.00099/min after. SDK swap. |
| **100ms** | ~$0 | 10,000 free conferencing min/mo; audio-only 75% off. SDK swap. |
| **Agora** | ~$8 | $0.99 / 1,000 voice min. SDK swap. |
| **No SFU: WebSocket/Opus or Icecast + WS state** | ~$0 | The host already holds the agent's `MediaStream`; encode once, fan out as a one-way audio stream, keep scene state on the existing data channel. 0.5–2s latency, scales trivially. New encoder path, but the observers are listen-only so it fits the product. |

### What "free" covers — and the meter it doesn't

Self-hosting removes the SFU bill, not the broadcast bill. The broker's voice is
an ElevenLabs ConvAI session, billed **per connected minute** ($0.08/min on
every tier; Free includes 15 min/month, Creator $22/275 min, Pro $99/1,238 min).
A 12h room is 720 connected minutes ≈ **$58 even if she speaks for ten of
them** — silence is billed. LLM tokens are billed on top. So:

| Route | Cash cost, 12h marathon | Trade-off |
|---|---|---|
| Self-host SFU + ElevenLabs | ~$58 + box | Best voice, least work; the meter is wall-clock, not speech |
| Self-host SFU + LiveKit Agents (OSS) + local STT/LLM/TTS | box only | Genuinely $0 marginal; 1–2s latency on GPU/M-series, 3–5s on a CPU box; quality below ElevenLabs; a real refactor |
| Self-host SFU + ElevenLabs on a **segmented** schedule | ~$10–20 | Shorter on-air windows (e.g. 3h/day) instead of one 12h room |

### The zero-marginal-cost route (a fresh box)

Cash cost: **the box, and nothing else.** A CX22-class instance is ~€4–8/mo.
Point `LIVEKIT_URL / LIVEKIT_API_KEY / LIVEKIT_API_SECRET` at it and the app is
unchanged — the token route signs the same JWTs, presence reads the same admin
API.

| Layer | Choice | Licence / cost |
|---|---|---|
| SFU | LiveKit server | Apache 2.0 |
| NAT traversal | built-in TURN (or coturn) | free |
| TLS | Let's Encrypt | free |
| DNS | existing `trustfall.xyz` subdomain | free |
| Avatar | VRM in the repo | CC0 |
| Agent harness | LiveKit Agents | Apache 2.0 |
| STT | Whisper.cpp | MIT |
| LLM | Ollama + a small instruct model | MIT |
| TTS | Kokoro or Piper | Apache 2.0 / MIT |
| Chain reads | Base public RPC | free |

What it buys: no per-minute SFU, no per-minute voice, no vendor in the media
path. What it costs: voice quality and the refactor below. It also buys
robustness — a server-side agent survives the host closing a tab; today the
show dies with the browser.

### The cheapest paid routes

- **One 12h event:** Creator ($22, 275 min) + overage lands at ~$58 on any
  tier; Pro ($99, 1,238 min) only pays off past ~1,238 min/month. Do not buy Pro
  for a single marathon.
- **Segmented schedule:** 3h/day instead of one 12h room cuts the wall-clock
  meter to ~$15 and concentrates attendance. This is also the better answer to
  the streaming-token decay data (Phase D2).
- **Free hearing test:** ElevenLabs Free includes 15 minutes — enough to prove
  the whole path (host publish → observer hears → captions → deliberate close)
  before spending anything. Run it there first.
- **Session cap:** the desk's own cap is 6h (`HETTY_BROADCAST_MAX_MS`), so a
  12h marathon is two sessions. Budget wall-clock minutes, not speech.

### Sprint recommendation

Pay the **$50 Ship plan**. The code already speaks LiveKit; the binding
constraint is the unproven hearing test, not $50. Do not optimise transport
before the room has been heard.

### After the submission — moving the voice local

Only if the room becomes permanent. Sequence:

1. **Self-host LiveKit** on a *separate* small Hetzner instance (CX22-class is
   plenty for audio-only at 50 listeners). Do **not** put it on the shared
   `snel-bot` box: nginx owns 443 there, ~12 other PM2 apps share CPU, and
   LiveKit wants host networking plus a wide UDP range.
2. Self-host requirements (single node, Docker Compose):
   - **Ports:** 7880/tcp signalling, 7881/tcp WebRTC-over-TCP, 50000–60000/udp
     RTP, 3478/udp TURN, 5349/tcp TURN-TLS. The UDP range is the classic
     failure — it must be genuinely reachable.
   - **Networking:** host networking (Docker port mapping cannot carry the UDP
     range at any real participant count); `rtc.use_external_ip: true`.
   - **DNS:** two names — `livekit.` and `livekit-turn.` — both A records to the
     box; Caddy/nginx terminates TLS. Redis only needed for multi-node.
   - **TURN is not optional:** a meaningful share of real users sit behind
     symmetric NAT and cannot connect without it.
3. **Stand up LiveKit Agents** on the same box and wrap the existing Hetty
   prompt and tool schema as a server-side agent. The prompt and tools are the
   asset; only the host changes.
4. **Move tool dispatch** from the browser-hosted ConvAI client tools to the
   server-side agent, emitting the same scene-drive messages over the data
   channel. `lib/hetty/broadcast-state.ts` and the scene-drive bus are the
   contract — no wire change.
5. **Swap the voice stack:** Whisper.cpp (STT), Ollama with a small instruct
   model, Kokoro/Piper (TTS). Measure end-to-end latency on the actual box
   before committing a marathon; a CPU-only box is 3–5s, which is acceptable
   for chat replies but should be heard before it is promised.
6. **Keep ElevenLabs as a flag-selected premium voice** for short interactive
   desk calls; the broadcast runs local. One persona, two transports.
7. Keep the observer path behind the one adapter (`lib/hetty/observe.ts`) so the
   no-SFU listen-only mode stays available as a zero-cost fallback and as the
   escape hatch if a marathon outgrows the box.

Non-goal: parity with ElevenLabs' voice. The local stack exists for the
marathon's wall-clock economics, not to replace the desk's interactive line.

The transport choice must not change the wire format. `lib/hetty/broadcast-state.ts`
is the contract; a self-hosted SFU or a plain WebSocket fan-out is a different
pipe for the same `{v:1}` messages.

## Phase C — Marathon event & build-in-public

- [ ] Launch-day marathon: one 6–12h "the desk is open" window around
      the coin's first day — concentrates volume, holders, presence
- [ ] Onchain milestones drive the broadcast (holder count, premium
      thresholds trigger broker call-outs)
- [ ] Optional: OBS on the host browser → X/Twitch restream
      (separate decision, no infra dependency)
- [ ] Dated build-in-public posts on X **and Farcaster** (Base judges
      live on Farcaster) — desk hours announcements, progress clips,
      marathon recap; $6k build-in-public prize is a parallel goal
- [ ] Submission write-up for the track

### Social content framework (2026-11-28)

Audience/stakeholders: Base-ecosystem users curious about tokenized stocks
(non-US), the Stocks Maxxing judges, the Feel.cash partner, and future coin
holders. 2026 research says: short vertical clips and founder-led posts beat
long streams; educational narrative beats hype; every post ties back to the
token's purpose; clips beat static.

**Quality rubric — a clip ships only if all five hold:**
1. *Real product, not vibes* — shows an actual desk action (voice exchange,
   estimate, paper filing, coin launch), never a bare render.
2. *Hook in the first 1–2 s* (a spoken line or a number on screen).
3. *Facts from our own API* — any price shown comes from `/api/stocks/marks`,
   and the non-US framing appears where relevant (FAQ exclusion).
4. *Brand-consistent* — same character via fal reference images (≤5 people);
   captions always burned in (most watch muted); one CTA per clip (listen
   link, coin, or the submission form).
5. *Curated, not firehosed* — every asset passes the rubric before posting;
   prompts, seeds and model IDs are logged per asset so anything can be
   regenerated or defended to a judge.

**Visual-first publishing gate (2026-12-02, owner-directed — HARD RULE):**
rules alone failed once already — the 2026-12-02 attestation thread shipped
text-only despite the framework. The gate is therefore structural, not
aspirational:

*No post is composed without a media artifact attached.* Before any publish,
all five checks must pass:
1. Media attached (image or video — video preferred; X 2026 algo: video > image)
2. Motion from the first frame if video — no static opens, no fade-in-from-black
3. A hook in the first second — a number, a face, or a spoken line
4. Captions burned in if any voice (most watch muted)
5. House palette/type — archival world, Fraunces + Plex Mono, no exceptions

A text-only post is a deliberate deviation the owner approves in writing,
per post — never a default. Threads are not exempt: the first post carries
media at minimum.

**Template library (the reason discipline is cheap):** every recurring
content type has a motion template built once, so each post costs minutes:
| Format | Template | Status |
|---|---|---|
| Character tape-cards | `scripts/tape-card-compose.sh` | proven (posts 2-4) |
| Desk-in-action demos | narrated screen capture (post 5 method) | proven |
| Tape observations (data posts) | `scripts/tape-observation-compose.sh` | built 2026-12-02 |
| Technical/evidence content | document-sequence style — NOT YET BUILT | next template |

**Variation — a rotating format calendar, tied to sprint milestones:**
demo clips (desk working) · "word of the trade" explainers (we already have
`share_desk_note` / `explain_concept` copy) · market-reaction clips from live
marks · behind-the-build (hearing test, fal pipeline) · marathon moments.
Aspect rotation 9:16 / 1:1 / 16:9; lengths 5–15 s; the Loom gets the long cut.
Measure per-clip views/engagement/link-clicks and let the numbers pick the
next batch's format — the loop feeds itself.

**Copy direction 2026-11-28 (owner feedback: no advertorials).** Lead with a
quoted line the video actually says (audio and text must match — transcribe
new clips with AssemblyAI before writing copy around them), then the reader
benefit (check her work / you hold the keys / it's gone when it's gone), then
one question. No feature lists. @trustfallxyz is a fresh **umbrella** account
shared across trustfall projects: house-of-brands voice, one "room" per
project per week, cross-promote only when relevant. 2026 algo: engagement
gates non-follower reach — post daily, reply to 5–10 niche accounts, author
answers in-thread, no "vote for us".

**Post 1 (2026-11-28, live):** first video post on `@trustfallxyz` (see the
profile; the status id is in the session journal) —
video `hetty_punch1.mp4` (Hetty: *"I don't do tips. I do receipts."*) + copy
*"'I don't do tips. I do receipts.' An AI broker, live in a room. She drafts
the trade, you hold the keys — every quote ships with its receipt: price,
evidence, venue, time. Check her work. What's on your ticket? @buildonbase"*;
room link posted as a follow-up tweet (reply modal flaked in headless — retry
reply-via-UI later). Clip transcripts on file: `hetty_talking.mp4` = "Claflin,
Hetty speaking. The on-chain book is open. What would you like to put on the
ticket?"; `hetty_talking_tape.mp4` = "Word of the trade: the tape. It is the
record of what actually happened. Everything else is commentary."

**Post 2 (2026-11-29, live):** Solana-focused Jesse shoutout on
`@trustfallxyz` — status id `2127030947740631319` — video
`generated-media/jesse_tape_card.mp4` (960x540, 4.7 s, the archival
tape-card treatment) + copy *"'You hold the keys. I write the receipt.
Solana keeps it.' Every order at Jesse's desk ends in a receipt filed on
@solana — yours to verify, yours to strike. What should a broker's receipt
prove? A @dev3pack build — try it: claflin.trustfall.xyz/?desk=jesse&view=room"*.
Tags @solana and @dev3pack (the hackathon's global account; @dev3pack_ve is
the Venezuela chapter). AssemblyAI transcript of the audio: "You hold the
keys, I write the receipt, Solana keeps it." — matches the quoted copy
verbatim. The "yours to strike" line references the post-window
receipt-revocation feature (commit `34b3605`).

History of this post: the first version (status id `2127020326693528009`)
shipped a Pixar-style generated Jesse — off-canon, since deleted and
reposted in the archival treatment per the character canon below. The
Pixar-generation pipeline produced `jesse_stylized.png` /
`jesse_talking.mp4` — retired, non-canon, kept on disk only as a record of
what not to do.

**Character representation canon (2026-11-29, locked after the Pixar
misfire).** The characters are the house's dead namesakes, represented by
**real public-domain archival photographs** mounted as evidence — never
modern animation. Pixar/cartoon/CGI-stylized characters are off-canon for
this project: the ethos is the archival world of 1870–1930 Wall Street, and
every asset must steep the audience in that period. Rules:

1. *Source images*: public-domain archival photographs only, provenance
   recorded (Commons file name). Hetty: `hetty-loc.jpg` (seated portrait).
   Jesse: Ticker Magazine frontal portrait (`File:Jesse Livermore.png`,
   PD) restored/upscaled via `fal-ai/nano-banana-pro/edit` — restoration of
   a real photograph is honest; fabrication is not. The winfactory broker
   card assets (`entries/claflin-broker-cards/project/*/assets/`) are the
   source of truth.
2. *Treatment*: framed portrait on the character's wall, serif italic
   epithet caption, scrolling ticker tape — same composition as the foyer
   cards. Reusable composer: `scripts/tape-card-compose.sh`.
3. *Per-character canon*: Jesse — ink-green wall `#16211a`, epithet "the
   Boy Plunger", tape "TIMING FIRST ·· STORY SECOND ·· 64⅜ 112½ 31¼".
   Hetty — navy wall, epithet "the Witch of Wall Street", tape "DOWNSIDE
   FIRST ·· CONVICTION SECOND ·· 12,400 8,150 41,600". Palette: ink
   `#16211a`, paper `#e7dfc9`, brass `#c5ac78`, paper-ink `#27362b`; type
   Fraunces + IBM Plex Mono (OFL).
4. *Motion*: product cards keep faces still ("objects move, faces never
   do" — winfactory locked direction). Social clips MAY lipsync the
   archival portrait (`fal-ai/sync-lipsync/v3/image-to-video` passes
   black-and-white historical figures even though photoreal modern faces
   trip fal's filter) — established by the shipped Hetty punch clips and
   the Jesse tape card.
5. *Voice*: always the desk's own ElevenLabs voice; transcribe with
   AssemblyAI before writing copy (unchanged).
6. *Masters*: canonical archival sources live in the character canon
   library — `generated-media/canon/<character>/` locally, mirrored at
   `snel-bot:claflin-media-canon/`, provenance and usage rules in
   `docs/CHARACTER_CANON.md`. Never generate a character face from
   scratch when a master exists; derivatives record their pipeline.

**Post 3 (2026-11-29, live):** Tennie's debut on `@trustfallxyz` — status
id `2127080036004200486` — video `generated-media/tennie_tape_card.mp4`
(960x540, tape-card treatment) + copy *"'They meant the laugh. I kept the
book open.' Tennie Claflin opened the first brokerage women ran on Wall
Street — and let clients read their own book. This house carries her name.
Who should get to read the tape? Her desk:
claflin.trustfall.xyz/?desk=tennie&view=room"*. No hackathon tags — a pure
lore/brand post for feed variety. First end-to-end validation of the canon
library: Bradley & Rulofson master cropped to the portrait derivative,
lipsynced raw (no restoration needed — the scan is that good), composed
with her canon wall `#1b261d`, epithet and tape. AssemblyAI transcript
verified verbatim before copy was written.

**Media hosting (2026-11-29):** pipeline lesson — fal's lipsync rejects
data: URIs and cannot fetch wikimedia upload URLs, and `rest.fal.run` is
unreachable from this network, so derivatives need durable public hosting.
Created **`github.com/sneldao/claflin-media`** (public): the canon masters,
production derivatives and PROVENANCE.md live there, and
`raw.githubusercontent.com` URLs work as fal inputs. This is the interim
canonical store until the `claflin-media` Hetzner bucket is provisioned
(keys do not exist server-side yet — the bucket design in OPERATIONS.md is
aspirational, not implemented). Large videos stay out of the product repo;
the media repo is the archive.

**Post 4 (2026-12-01, live):** Halley's debut on `@trustfallxyz` — status
id `2127769572321423460` — video `generated-media/halley_tape_card.mp4` +
copy *"'I called a comet home. I can wait out a curve.' Halley priced
annuities from burial records, then called the comet's return. His desk
gives a token an observed opening — not a price it must follow. What should
a launch open at?"* — desk link posted as a threaded reply (the reply modal
worked this time, unlike post 1). Completes the four-character debut set.
Pipeline firsts: a **painted portrait** lipsyncs cleanly (RMG Murray
portrait, sepia-graded at input per the archival treatment — derivative
`canon/halley/halley-sepia-crop.png`); AssemblyAI transcript verified
verbatim. Durability fix: overnight /tmp purge took the composition fonts —
Fraunces italic + IBM Plex Mono now live in the claflin-media repo `fonts/`
and locally at `~/.claflin/fonts/`; `scripts/tape-card-compose.sh` updated
accordingly. Engagement check before posting: posts 2-3 at 7-8 views each,
no replies — fresh-account baseline, no feedback to log. Note: umbrella
account also carries non-Claflin trustfall content (Clawdy posts) — the
house-of-brands pattern working as designed; Claflin keeps its one-room
cadence.

**Post 5 (2026-12-01, live):** First desk-in-action clip — status id
`2127799670583828540` — video `generated-media/jesse_desk_in_action.mp4`,
desk link in threaded reply. New format: real product footage (cut from the
Dev3pack capture, `artifacts/dev3pack/claflin-demo-nocaptions.mp4` 4.5-29.3s)
with four separately-generated ElevenLabs narration beats placed at scene
times (v1-v4 in generated-media/demo_v*.mp3) and Plex Mono captions burned
at matching times. This is the "real product, not vibes" format — distinct
from the tape-card lore format. Dev3pack results note: global top 10 and
regional winners announced around Breakpoint London; no evidence Claflin
placed in any track.

**Posts 6-7 (2026-12-02, live):** Partner-strategy content, first round.
Post 6 — status id `2128181151454076966` — the first *desk tape* observation:
real spread data pulled from the production marks API during market hours
(NVDAx/AAPLx/TSLAx vs Backed ref, three timestamps nine minutes apart,
capturing a genuine AAPLx flip from −6.6bps discount to +16.3 premium and
back). Rendered as an archival tape card (HTML screenshot pipeline,
`generated-media/tape-card/tape-observation.html` — reusable franchise
template). Tags `@xStocksFi`, asks "which one is the price?" Post 7 — the
attestation thread, status id `2128181989140513170`, seven posts — tombstone
design, invariants, the two solscan proofs, 234-line program source, tags
`@solana` in post 1 only.

**Browser automation lessons (costly, now documented):**
1. X's thread composer paginates posts and behaves erratically under
   automation — text silently lost. Do not use it. Reply-chaining works.
2. NEVER target chain replies via `with_replies` ordering: it is not
   chronological — high-engagement posts (the security monolith post) float
   above newer ones. The entire first chain attempt misrooted onto the
   security post; all six stray replies were deleted and rebuilt correctly.
3. On any post page, ancestors render ABOVE the focused post — never use
   first-article selectors. Target articles by exact status-id match against
   the time-link href.
4. Always verify the reply modal's context text contains the parent's words
   before typing. This check caught the second near-miss before it posted.
5. Deletion verification: the "This post was deleted" state does not render
   immediately after confirm — verify by revisiting the URL later; a deleted
   post shows a doesn't-exist error.
6. The account guard caught a live wrong-account state (`@persidiandotcom`)
   before composing — the user runs several trustfall-project accounts in
   the same browser. Verify before EVERY publish, no exceptions.

**Reply pass 1 (2026-12-01, live):** First community-engagement round — four
replies, per the framework's reply-habit rule. Style per owner direction:
compliment specific to their build, collaboration/co-promotion hook, no
secret-sauce probing. Targets: `@Carita_Emelie` (kwuo — fellow
Solana+ElevenLabs voice build, offered boost), `@tobi_lay` (Argentina winner,
cross-promotion offer), `@wicked_devss` (offline phone-call agentic payments,
cross-posting offer), `@RWAWatchCN` (xStocks/Ondo executable-quote analysis —
deepest niche alignment; offered our live on-chain vs stock-ref spread
observations as input to their coverage). Follow-up: check for responses in
tomorrow's engagement pass; `@RWAWatchCN` is the highest-value relationship
if it responds. Browser lesson: status pages can render two articles — scope
reply-button clicks to the first article via DOM.

**Feedback loop (2026-11-28):** replies and quote-posts on desk tweets are
product input — legitimate, specific feedback gets logged here and considered
for the roadmap (e.g. a requested feature that also serves the Base product
score). Check notifications daily during the sprint; ignore spam/engagement
bait. Log format: date · account · ask · decision (ship / roadmap / no).

**Storage (see OPERATIONS.md "Media storage"):** originals and derived assets
live in a Hetzner Object Storage bucket (S3 API), not on the app server and
not in git beyond tiny brand files in `public/`; the marathon tape is
recorded by LiveKit egress straight into the same bucket and is also the
source audio for late-joiner recap lipsync.

## Phase D — traction the judges can verify

50% of the score is verified onchain usage, and the record is the product's own
thesis. These are the two ways to make the score follow the story.

**D1 — File the record onchain (recommended).** When a paper instruction is
filed, write a cheap Base attestation or event: `hash(ticketId, desk,
instrument, side, amount, filedAt)`. The public page lists filings; anyone can
verify the house's record without trusting the app. This is not gamification —
it is "a house that keeps a record", made auditable — and it produces exactly
the metric Base is scoring. Design questions to settle before building:

- contract shape (one emitter + `Filed` event, or EAS attestation);
- what is hashed and what stays private (amounts are paper, but still);
- batching (one tx per filing vs a periodic Merkle root) and cost;
- whether the onchain record is a new ledger view or a link from the existing
  paper record (`components/desk/PaperHistory.tsx`).

**Feel.cash mechanics, confirmed from docs 2026-12-04** (docs.feel.cash — holder-stock-rewards, stock-pairings, chains, x-launcher):

- Holder Stock Rewards are real and native: **0.85% of completed buy+sell volume** (the holder share of the standard 1.5% trading fee) accrues to a reward pool paid in the paired stock token, distributed by **TWAB — time-weighted average balance**. Holding longer earns more; the anti-flip mechanic is built into the platform rather than something we invent.
- The cost is explicit: the launch-time **Who earns them** switch is either/or — *Holders* means the creator receives **no** creator fees. The house giving up its fee share is a real cost and, read the other way, exactly the sentence the brand can say on the tin.
- The payout asset is a separate choice: the paired stock token **or USDC**. Stock-token payouts are the stronger brand alignment; they also inherit the xStock non-US eligibility boundary the house already enforces, which the launch copy must state rather than discover.
- `AAPLc` on Base is a confirmed live pairing (Apple on Robinhood Chain is `AAPL` — a different asset; do not mix them). Pairing and chain are immutable at launch. First Base launch in 24h is free.
- A launch can be initiated **from X by mentioning @feeldotcash** with the pairing and the holder-rewards instruction in one post — which means the launch itself can be a public, timestamped, build-in-public artifact rather than a dashboard action.
- A stock pairing alone does not enable rewards; the reward configuration is verified in the launch flow before signing.

**D2 — Give the coin a reason to exist at 6pm.** Pick one flywheel before
launch, not after:

| Option | Mechanism | Trade-off |
|---|---|---|
| Holder-earned stock | Creator fees buy the paired tokenized stock and pay holders (Feel.cash native) | Aligns holders with the desk; needs a claim surface |
| Milestone desk-hours | Holder count extends the broadcast window | Concentrates the marathon; decays when milestones stop |
| Patronage record | The coin is a pass to the published record / archive | Weakest short-term price support, strongest long-term story |

**D3 — Instrument traction honestly.** Holder count, onchain filings, volume,
listener count, and returning listeners — separated from paper results and from
anything simulated. No vanity metrics, no implied fills.

**Exit evidence:** a judge can open Base, see the house's filings or holder
activity, and match it to the submission without taking our word for it.

## Safety & boundaries

- Broker commentates, never advises. Prompt-injection from live chat
  is assumed — chat input is rate-limited, sanitized, never reaches
  tool calls unfiltered.
- Voice cannot sign, submit, or record — existing tool policy holds.
- No persistent recording: ephemeral rooms, no VOD, nothing to
  moderate after the fact.
- Copy keeps the paper/live distinction discipline the repo already
  enforces — a coin community does not blur what a record is.

## Explicitly out of scope (this sprint)

- Photoreal hosted avatars (HeyGen/Tavus) — session caps and per-minute cost
  made them wrong for a marathon when this was written. Simli is now
  ~$0.009–0.01/min (a 12h marathon ≈ $7), so the cost objection no longer
  holds market-wide; it stays out of scope for **integration risk and time**,
  not price. Anam/Simli audio-passthrough remains the upgrade path.
- A self-hosted SFU before the submission. Provisioning LiveKit OSS is a
  separate box, two DNS names, a UDP range and TURN — a week of work that does
  not move the hearing test. Do it after 12 Dec if the room becomes permanent.
- Transport changes (Cloudflare Realtime, Daily, 100ms, no-SFU fan-out) before
  the room has been heard end to end.
- Live-broadcast ports for Jesse / Tennie / Halley — the house stays
  furnished; only Hetty gets a microphone this sprint
- New paper-trading features, Robinhood Chain work, Solana work

## Risks / open questions

| Risk | Mitigation |
| --- | --- |
| ~~ConvAI audio can't be extracted~~ ✅ solved via WebRTC transport (`getRoom()` + track republish) | — |
| Off-label use of `protected` connection breaks in an SDK upgrade | Pin `@elevenlabs/react` version; wrap access in one adapter module |
| Nobody tunes in — visible evidence of no traction | Marathon is the launch event, not an ongoing channel; seed the room before going live |
| Scope creep into Jesse/Tennie before Dec 5 | Out-of-scope list above; revisit after submission |
| LiveKit/observer egress cost if the room fills | Observer caps; state-only sync keeps per-client cost near zero |

## Decision log

| Date | Decision | Why |
| --- | --- | --- |
| 2026-11-17 | VRM in-scene over photoreal API avatar | Drives the scene, on-brand, no per-minute cost or session caps |
| 2026-11-17 | LiveKit Cloud state-sync over video fan-out | No media servers; observers render locally; ephemeral rooms |
| 2026-11-18 | Observer tokens are subscribe-only in the signed grant | Read-only enforced server-side; a tampered observer client still cannot publish |
| 2026-11-18 | Missing role defaults to observer, host rooms never reused | Least privilege; a forwarded link cannot carry publish rights or revive a dead mic |
| 2026-11-18 | Host broadcast behind `NEXT_PUBLIC_HETTY_BROADCAST` | It moves the line to WebRTC; that path has to be heard with a real mic before it is the default |
| 2026-11-18 | Observers decode onto the local scene bus instead of a second render path | One bus drives both rooms, so the observer's scene cannot drift from the host's without a test noticing |
| 2026-11-18 | Audience joins only on a press, never on load | Autoplay rules make a silent "listening" bar a lie; the press is both the browser's gesture and the listener's consent |
| 2026-11-19 | Presence reads LiveKit's admin surface, not a flag or a guess | A room is a broadcast only while a `hetty-host-*` participant is in it; observer-only zombie rooms never light the lamp |
| 2026-11-19 | Admin reads are advisory everywhere | An unreachable room list means unknown/allow, never a fabricated closed and never a locked door |
| 2026-11-19 | One broadcast at a time, refused at the mint | The desk is one voice; a second host ring gets `session_active`, not a shared room |
| 2026-11-19 | The cap ends the call, not just the room | `HETTY_BROADCAST_MAX_MS` runs the same deliberate end as the button, so listeners hear 'closed' |
| 2026-11-19 | Admin client over plain HTTP/Twirp, hand-minted grants | The token route already signs JWTs by hand; the room service needs the same shape, not a second SDK |
| 2026-11-20 | The broker's line rides the wire; the caller's never does | `{t:'line'}` carries agent speech only — no role field, so caller words structurally cannot leak; a listener reads the desk muted or sound-blocked |
| 2026-11-20 | Host departure ends the show, not the last listener leaving | Presence keys on `hetty-host-*`; a room of orphaned listeners is a stale link, not a broadcast |
| 2026-11-20 | The wire's activity level warms the room, not just her mouth | One smoothed signal fans out like Codrops' scroll velocity — voice lifts the lamp for host and listener alike at zero extra wire cost; deadband to zero keeps silence calm |
| 2026-11-17 | Coin launch gated on avatar | The differentiator is the broadcast persona; launch without it is just another Feel coin |
| 2026-11-28 | Deadline treated as 12 Dec; internal launch/submit 5 Dec | Official Rules §2 and the Quest page say 12 Dec; Base's 5 Nov announcement said 5 Dec. The extension buys a week of hearing-test and traction work |
| 2026-11-28 | LiveKit Cloud **Ship** for the sprint, not Build | A 12h room with 10 listeners is ~7,920 participant-minutes; Build's 5,000 hard cap ends the marathon mid-room. $50 is not the constraint |
| 2026-11-28 | Self-host LiveKit only after submission, on a separate box | The shared `snel-bot` host has nginx on 443 and ~12 other PM2 apps; LiveKit wants host networking and 50000–60000/udp. Provisioning now does not move the hearing test |
| 2026-11-28 | Observer path stays behind one adapter so a no-SFU listen-only mode remains possible | Observers are listen-only; a WebSocket/Opus fan-out is the zero-cost fallback if a marathon outgrows the box |
| 2026-11-28 | The paper record goes onchain (Phase D1) | 50% of the score is verified onchain usage, and the record is the product's own thesis; an attestation makes "a house that keeps a record" auditable |
| 2026-11-28 | Coin flywheel chosen before launch, not after | Streaming-token data shows value that exists only while the stream is live; Feel.cash's holder stock rewards are the native countermeasure |
| 2026-11-28 | Photoreal reconsidered only after the hearing test | Simli at ~$0.01/min makes a 12h marathon ~$7, but a transport/avatar change before the room is heard is the sprint's biggest avoidable risk |
| 2026-11-28 | Self-hosted transport is free; the **voice** is the meter | ElevenLabs bills per connected minute ($0.08), so a 12h room is ~$58 even when she is silent. Self-hosting removes the SFU bill, not the broadcast bill |
| 2026-11-28 | Hearing test runs on the ElevenLabs Free tier (15 min) before any spend | It proves host publish → observer hears → captions → deliberate close for $0 |
| 2026-11-28 | A 12h marathon is two 6h sessions | `HETTY_BROADCAST_MAX_MS` caps a session at 6h; budget wall-clock minutes, not speech |
| 2026-11-28 | The local voice stack is a post-submission project | LiveKit Agents + Whisper/Ollama/Kokoro is the €5/mo route, but moving tool dispatch server-side would put the hearing test at risk this sprint |
| 2026-11-28 | Hearing test runs on the **Creator-plan** ElevenLabs account (275 ConvAI min), not Free | The ego-browser profile is logged into a Creator account (130,963 credits, renews Dec 27); the Pro key in `.env.local` is exhausted (707,180/707,180) and cancels 2026-11-29. Supersedes the Free-tier row above |
| 2026-11-28 | Sprint voice key is `ELEVENLABS_API_KEY_CREATOR` ("claflin-hetty-sprint", ElevenAgents write) | Created 2026-11-28 in the Creator account; agent IDs are per-account, so Hetty's agent is recreated there via `scripts/hetty-agent-config.mjs` before the hearing test |
| 2026-11-28 | LiveKit project `nuncio` confirmed on **Build** (2/5,000 participant-min used), key "hetty-desk-broadcast" | Keys are in `.env.local` and whitelisted in `ecosystem.config.js`; Build covers the hearing test, **Ship ($50) is still required before the marathon** (~7,920 participant-min) |
| 2026-11-28 | Feel.cash coin launch needs a fresh login in the ego profile | The public site loads logged-out; wallet/app login happens at launch time, which stays gated on the Phase B hearing test |
| 2026-11-28 | Mic permission is pre-flighted at ring time, not mid-call | The browser prompt is one-time per origin, but a mid-session failure wastes a house room; the `getUserMedia` probe runs inside the ring click and a refusal ends the ring cleanly |
| 2026-11-28 | Ship the machine-readable surface (`/llms.txt`, `GET /api/desk/manifest`) | Agents are first-class users (and the Agentic Stock Finance track rewards it); the `{v:1}` broadcast wire contract was already machine-readable |
| 2026-11-28 | Phase B integration bugs fixed: proxy route allowlist + CSP LiveKit origin | The hearing test caught both — `/api/hetty/livekit-token` and `/api/hetty/presence` were 404 behind `proxy.ts`, and `connect-src` refused the house room's `wss://*.livekit.cloud` |
| 2026-11-28 | Adopt fal.ai for **offline** media only: social clips, Loom b-roll, late-joiner recap lipsync, coin art, 3D props | Pay-per-use with free queue time makes a few dollars of video go far, and build-in-public is 25% of the score; real-time WMA/photoreal stays post-submission so it cannot risk the hearing test |
| 2026-11-28 | Ship the **pre-trade risk receipt** (`components/desk/RiskReceipt.tsx`) on both the Hetty and Jesse slips after the hearing test passed | Dual-use: satisfies the Dev3pack in-window feature requirement (note in `docs/DESKS.md`) and lifts the Base submission's product score (25% weight) under the safety-first evidence-brokerage pitch; binds quote + evidence + venue/rail + mode + timestamps + review state, machine-readable via `data-receipt-id`/`data-mode`/`data-review-state` |
| 2026-11-28 | Launch venue stays **Feel.cash**, not Clanker/Stonks/Hydropump — re-confirmed after Clanker + Sento joined as partners (Nov 24) | Clanker's partner prizes ($1,750 stock meme + $1,750 programmable stock market) reward categories, not launch venues, and a Clanker coin is the pump.fun streamer-coin decay pattern with no holder flywheel; Feel.cash's stock-paired coin with cash creator fees + holder stock rewards is the native countermeasure, sits in the Meme & Community Economies track, and partner prizes stack with the track prize (Rules §8). Stonks Exchange's $25k bounty wants coins launched *on* Stonks — flag at submit time whether a Feel.cash launch also qualifies, but don't move the launch for it |
| 2026-11-28 | ~~**Dev3pack submission abandoned — ineligible, do not file.** Sprint focus is 100% Base Stocks Maxxing~~ (struck — superseded by the 2026-11-29 correction row below) | ~~Registration dashboard (`app.dev3pack.xyz/hackathon/register/apply`) requires gender + university + year of study: the event is for women student teams (#Womeninweb3). Filing would falsify eligibility. The pre-trade risk receipt shipped 2026-11-28 remains the Base product feature (25% weight), not a Dev3pack asset~~ |
| 2026-11-29 | **Correction: Dev3pack submission was filed** — the row above is superseded | The women-only reading was wrong (the form's gender field includes Man/Non-binary/Prefer not to say; the event is still student-framed, so eligibility answers remained the entrant's own determination). A solo team was created and the entry submitted ~06:38 UTC, before the 07:00 UTC deadline, on four tracks (Overall, DeFi, Agentic, ElevenLabs) with the risk receipt and the owner-signed Solana receipt-attestation program as the in-window features — see `docs/DESKS.md` §Dev3pack and README §Dev3pack Solana evidence. Receipt striking landed post-window and is labelled as such |
| 2026-12-02 | **Dev3pack closed — did not place.** Contest record only | In-window work (risk receipt, receipt attestation) stays as product infrastructure. Sprint focus is 100% Stocks Maxxing (closes 12 Dec); Long Tail entry gated on 8 Dec per ROADMAP §Candidate opportunity |
| 2026-12-03 | Long Tail takes priority; this supersedes the 2 Dec focus note | Follow the [December handoffs](../ROADMAP.md#december-evidence-and-handoffs). Hetty remains the Base distribution experiment, not a second submission of the Reactive contracts. |

## Key references

- Scene controller: `lib/night-desk-scene.ts` (poses, tour, lamp, `setView`/`setTour`/`setStage`)
- Hetty ConvAI session + client tools: `components/desk/HettyCallSession.tsx`
- Host broadcast adapter (the one off-label read): `lib/hetty/broadcast.ts`
- Broadcast wire format: `lib/hetty/broadcast-state.ts`
- Shared tool-handler pattern: `lib/jesse/desk-tools.ts`
- Session routes (token-server pattern): `app/api/hetty/session`, `app/api/desk/jesse/session`
- Existing docs: `docs/PRODUCT.md`, `docs/PRODUCT.md`, `docs/DESKS.md`
- Avatar research: gabber.dev VRM+Next.js guide; TalkingHead (Mixamo/ARKit visemes); Anam & Simli audio-passthrough docs; forasoft real-time avatar architecture
- Contest: base.org/stocksmaxxing · base.org/stocksmaxxing/rules · docs.feel.cash (launch mechanics, Base pairings)
- Feel.cash launchpad (stock-paired coins, creator fees in cash, holder stock rewards): feel.cash · App Store listing "Feel.cash: Tokenized Stocks"
- Streaming-token performance data: solanafloor.com "Pump.fun Livestream Tokens: Hype, Risk, and Onchain Reality"; beincrypto.com "The Risks and Opportunities of Streaming Tokens"
- LiveKit pricing and self-hosting: livekit.com/pricing · livekit.io docs (self-hosting, ports, TURN) · meetrix.io "How to Self-Host LiveKit"
- Alternative transports: developers.cloudflare.com/realtime/sfu/platform/pricing · daily.co pricing · 100ms pricing
- Real-time avatar pricing: talking-avatar.dev "Best Real-Time AI Avatar APIs (2026)" · simli.com pricing
