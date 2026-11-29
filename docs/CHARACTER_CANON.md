# Character canon library — provenance

Canonical archival source masters for Claflin's desk characters. All sources
are public-domain archival works; original scans preferred over restoration.
This library is mirrored at `snel-bot:claflin-media-canon/` (22 MB) and is
meant to move to the `claflin-media` Hetzner Object Storage bucket once
upload tooling exists (see docs/OPERATIONS.md "Media storage").

## jesse — Jesse Livermore (1877–1940)

| file | source | license | notes |
|---|---|---|---|
| `jesse-ticker-restored.png` | Restoration (fal `nano-banana-pro/edit`, 2026-11-29) of the frontal portrait in `File:Jesse Livermore.png` (The Ticker magazine scan, Wikimedia Commons, PD). Restored master 896×1200. | PD underlying; restoration is a faithful enhancement, documented as such | PRIMARY for lipsync — frontal, clean. The small source scan (345×247) means fine detail is hallucination-assisted; re-restore if a better scan surfaces (archive.org `sim_magazine-of-wall-street` Ticker issues, unchecked). |
| `jesse-1923-profile.jpg` | Commons `File:Jesse Livermore (c. 1923).jpg` | PD | Strict profile — cannot lipsync. Static compositions only; it is the product card image. |

## hetty — Hetty Green (1834–1916)

| file | source | license | notes |
|---|---|---|---|
| `hetty-loc-cph3a42973.jpg` | Commons `File:Hetty Green cph.3a42973.jpg` (Library of Congress copy print) | PD | PRIMARY, 929×1252 — the portrait in the shipped punch clips; lipsyncs well. Higher-res alternate pose exists (`File:Hetty Green.jpg`, 1393×1995, flowered hat, spotted print) if a second look is ever needed. |

## tennie — Tennessee Celeste Claflin (1844–1923)

| file | source | license | notes |
|---|---|---|---|
| `tennie-bradley-rulofson.jpg` | Commons `File:Tennessee Celeste Claflin by Bradley and Rulofson.jpg`, 2913×4933 | PD | PRIMARY for lipsync — three-quarter near-frontal face at very high resolution (eyelash-level detail; verified no restoration needed). |
| `tennie-cabinet-card.jpg` | Commons `File:Tennessee Celeste Claflin.tif` — the period cabinet card captioned "MRS TENNIE C. CLAFLIN. BROKER." | PD | Canonical artifact — the card itself is period evidence of the Lady Broker. Ideal for static compositions; profile-ish face, not for lipsync. |

## halley — Edmond Halley (1656–1742)

| file | source | license | notes |
|---|---|---|---|
| `halley-rmg-bhc2734.jpg` | Commons `File:Edmond Halley, 1656-1742, Astronomer Royal RMG BHC2734.tiff` (Royal Museums Greenwich, Thomas Murray portrait), 2048px-scale master from the 4816×5870 TIFF | PD | PRIMARY. Pre-photography era — a painting is the period-correct treatment. Color original; grade to the house B&W/sepia treatment at compose time. |

## Rules of the library

1. Masters are never edited in place — crops, grades and restoration passes
   are derivatives, named as such.
2. Every generated derivative records its pipeline (model id, prompt, date)
   beside the asset or in docs/LIVE_DESK_AVATAR_PLAN.md.
3. New finds replace a master only when strictly better (resolution,
   frontality, condition); the superseded file is kept with `.superseded`
   suffix — never deleted.
4. Faces for lipsync must be near-frontal at ≥500px across the face region.
