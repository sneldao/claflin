#!/usr/bin/env python3
"""Assemble public/apple-desk-study.html — single self-contained file.
Stdlib only; deterministic output."""
import base64, json
from pathlib import Path

SRC = Path(__file__).resolve().parent
OUT = SRC.parents[1] / 'public' / 'apple-desk-study.html'

tpl = (SRC/'index.template.html').read_text()
css = (SRC/'study.css').read_text()
js = (SRC/'study.js').read_text()
editions = (SRC/'editions.json').read_text()
json.loads(editions)  # validate
editions = editions.replace('</', '<\\/')  # keep inside <script> safely
jesse_b64 = base64.b64encode((SRC/'jesse.webp').read_bytes()).decode()

html = (tpl
        .replace('__CSS__', css)
        .replace('__JS__', js)
        .replace('__EDITIONS__', editions.strip())
        .replace('__JESSE_B64__', jesse_b64))
for token in ('__CSS__','__JS__','__EDITIONS__','__JESSE_B64__'):
    assert token not in html, token
OUT.write_text(html)
print(f'{OUT} {len(html.encode())} bytes')
