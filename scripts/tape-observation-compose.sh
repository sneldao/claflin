#!/bin/bash
# tape-observation-compose.sh — render a motion tape-observation clip.
#
# Usage: tape-observation-compose.sh <tape-text> <caption> <stamp> <out.mp4> [duration]
#
# The franchise format for data posts: ink wall, paper tape band scrolling
# the observation continuously (motion from the first frame), Fraunces italic
# caption, methodology stamp. 1200x675, silent. Data text must already be
# verified against the production API before composing.
#
# Example:
#   tape-observation-compose.sh \
#     "NVDAx -2.5 > -4.3 > -7.1  ..  AAPLx -6.6 > +16.3 > -7.9" \
#     "the spread doesn't sit still" \
#     "JUPITER PRINT vs BACKED REFERENCE" out.mp4 9
set -e

TAPE_TEXT="$1"; CAPTION="$2"; STAMP="$3"; OUT="$4"; DUR="${5:-9}"
[ -n "$TAPE_TEXT" ] && [ -n "$CAPTION" ] && [ -n "$OUT" ] || { echo "usage: tape-observation-compose.sh <tape-text> <caption> <stamp> <out.mp4> [duration]" >&2; exit 1; }

FONT_DIR="$HOME/.claflin/fonts"
FRAUNCES="$FONT_DIR/Fraunces-Italic-var.ttf"
PLEX="$FONT_DIR/IBMPlexMono-500.ttf"

WALL="0x16211a"; PAPER="0xe7dfc9"; BRASS="0xc5ac78"; CREAM="0xe7dfc9"; PAPER_INK="0x27362b"

# repeat the unit enough that the scroll never exposes the edge:
# mono advance at fontsize 38 is ~22.8px/char; scroll is 90px/s
UNIT="$TAPE_TEXT  ··  "
REPEATS=$(python3 -c "print('$UNIT' * 4)")
SPEED=90

# write variable strings to textfiles — drawtext text= chokes on
# apostrophes/colons/unicode arrows; textfile= does not
TMPD=$(mktemp -d)
printf '%s' "$REPEATS" > "$TMPD/tape.txt"
printf '%s' "$CAPTION" > "$TMPD/caption.txt"
printf '%s' "$STAMP" > "$TMPD/stamp.txt"
printf '%s' 'CLAFLIN & CO. — THE DESK TAPE' > "$TMPD/masthead.txt"
printf '%s' 'CLAFLIN.TRUSTFALL.XYZ' > "$TMPD/corner.txt"
trap "rm -rf $TMPD" EXIT

ffmpeg -v error -y \
  -f lavfi -i "color=c=${WALL}:s=1200x675:d=${DUR}:r=30" \
  -vf "\
drawbox=x=-20:y=242:w=1240:h=150:color=${PAPER}:t=fill,\
drawtext=fontfile='${PLEX}':textfile='$TMPD/masthead.txt':fontcolor=${BRASS}:fontsize=22:x=(w-text_w)/2:y=58,\
drawtext=fontfile='${PLEX}':textfile='$TMPD/tape.txt':fontcolor=${PAPER_INK}:fontsize=38:x=60-t*${SPEED}:y=292,\
drawtext=fontfile='${FRAUNCES}':textfile='$TMPD/caption.txt':fontcolor=${CREAM}:fontsize=46:x=(w-text_w)/2:y=452,\
drawtext=fontfile='${PLEX}':textfile='$TMPD/stamp.txt':fontcolor=${BRASS}:fontsize=19:x=(w-text_w)/2:y=548,\
drawtext=fontfile='${PLEX}':textfile='$TMPD/corner.txt':fontcolor=${BRASS}@0.55:fontsize=15:x=(w-text_w)/2:y=628" \
  -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -t "$DUR" "$OUT"
echo "composed: $OUT"
