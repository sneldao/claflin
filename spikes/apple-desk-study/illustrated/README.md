# Illustrated cut — "The Night Wire"

Second, opt-in visual treatment of the offline Apple desk study for design
comparison against `public/apple-desk-study.html`.

## Provenance

| File | Source |
| --- | --- |
| `index.template.html` | New markup for this cut. Preserves every element ID, hash route, radio name/values, disclosure text and external URL consumed by the shared JS. |
| `visual.css` | New; layered on top of the parent's `study.css`, which is concatenated unmodified ahead of it. |
| `plate.svg` | Original hand-authored engraving (ticker under glass dome, AAPLx ribbon, shuttered exchange facade). No generated or external art. |
| `icons.svg` | `house-seal` paths ported verbatim from `components/desk/HouseMark.tsx`; the `g-*` glyph family is original line work. |
| `receiver.webp` | Cropped/resized (320w) derivative of `public/desk-receiver.webp` via ImageMagick `-trim -resize`. |
| `jesse.webp` | Reused byte-for-byte from the parent folder (crop of `public/media/jesse-card-v3-poster.jpg`). |
| `study.js` | Reused unmodified from the parent folder except one build-time substitution: the watch key becomes `claflin.study.apple.illustrated.watch.v1` so watches don't cross the two cuts. |
| `editions.json` | Reused unmodified; read-only input. |

## Build

    python3 spikes/apple-desk-study/illustrated/build.py

Writes `public/apple-desk-study-illustrated.html`. Stdlib only, deterministic.
