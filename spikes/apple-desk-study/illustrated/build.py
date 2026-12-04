#!/usr/bin/env python3
"""Assemble public/apple-desk-study-illustrated.html — single self-contained file.
Stdlib only; deterministic output. Reuses the parent's study.js verbatim except
the versioned watch-storage key, which is namespaced for this cut."""
import base64, json
from pathlib import Path

SRC = Path(__file__).resolve().parent
PARENT = SRC.parent
ROOT = SRC.parents[2]
OUT = ROOT / 'public' / 'apple-desk-study-illustrated.html'

tpl = (SRC/'index.template.html').read_text()
css = (PARENT/'study.css').read_text() + '\n' + (SRC/'visual.css').read_text()
js = (PARENT/'study.js').read_text()
before = "var KEY = 'claflin.study.apple.watch.v1';"
assert js.count(before) == 1
js = js.replace(before, "var KEY = 'claflin.study.apple.illustrated.watch.v1';")
editions = (PARENT/'editions.json').read_text()
json.loads(editions)
editions = editions.replace('</', '<\\/')
icons = (SRC/'icons.svg').read_text()
plate = (SRC/'plate.svg').read_text()
jesse_b64 = base64.b64encode((PARENT/'jesse.webp').read_bytes()).decode()
receiver_b64 = base64.b64encode((SRC/'receiver.webp').read_bytes()).decode()

html = (tpl
        .replace('__CSS__', css)
        .replace('__JS__', js)
        .replace('__EDITIONS__', editions.strip())
        .replace('__JESSE_B64__', jesse_b64)
        .replace('__RECEIVER_B64__', receiver_b64)
        .replace('__ICONS__', icons)
        .replace('__PLATE__', plate))
for token in ('__CSS__','__JS__','__EDITIONS__','__JESSE_B64__','__RECEIVER_B64__','__ICONS__','__PLATE__'):
    assert token not in html, token
OUT.write_text(html)
print(f'{OUT} {len(html.encode())} bytes')
