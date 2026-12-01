#!/usr/bin/env bash
# tape-card-compose.sh — compose a desk-character social clip in the house
# archival treatment: framed portrait on the character's wall, serif epithet
# caption, scrolling ticker tape. Same world as the foyer broker cards
# (winfactory entries/claflin-broker-cards) and the shipped hetty punch clips.
#
# Usage:
#   scripts/tape-card-compose.sh <portrait-video> <audio.mp3> <caption> <tape-text> <wall-hex> <out.mp4>
#
# Example (Jesse):
#   scripts/tape-card-compose.sh generated-media/jesse_archival_talking.mp4 \
#     generated-media/jesse_line.mp3 "the Boy Plunger" \
#     "TIMING FIRST ·· STORY SECOND" '#16211a' generated-media/jesse_tape_card.mp4
#
# Fonts: Fraunces italic + IBM Plex Mono, resolved from the winfactory broker
# card assets when present, else /tmp/claflin-fonts (OFL licensed).
set -euo pipefail

PORTRAIT="$1"; AUDIO="$2"; CAPTION="$3"; TAPE_TEXT="$4"; WALL="$5"; OUT="$6"

FONT_DIR="$HOME/.claflin/fonts"
WF_FONTS="$HOME/Dev/winfactory/entries/claflin-broker-cards/project/jesse/assets/fonts"
if [ ! -f "$FONT_DIR/Fraunces-Italic-var.ttf" ] && [ -d "$WF_FONTS" ]; then
  mkdir -p "$FONT_DIR"
  cp "$WF_FONTS"/IBMPlexMono-500.ttf "$FONT_DIR/" 2>/dev/null || true
fi
FRAUNCES="$FONT_DIR/Fraunces-Italic-var.ttf"
PLEX="$FONT_DIR/IBMPlexMono-500.ttf"
[ -f "$PLEX" ] || PLEX="$WF_FONTS/IBMPlexMono-500.ttf"

CREAM="0xe7dfc9"
PAPER_INK="0x27362b"

# tape string: repeat the unit until it is wide enough that a 150px scroll
# never exposes the edge (mono advance ~9.6px/char at fontsize 16)
UNIT="$TAPE_TEXT ·· "
REPEATS=$(python3 -c "print('$UNIT' * 10)")
TAPE_Y=460

# 1. static wall plate: grain, frame border, epithet caption, tape band
ffmpeg -v error -y \
  -f lavfi -i "color=c=${WALL}:s=960x540:d=1" \
  -vf "\
noise=alls=7:allf=u,\
drawbox=x=348:y=38:w=224:h=289:color=${CREAM}:t=1,\
drawbox=x=350:y=40:w=220:h=285:color=${CREAM}:t=2,\
drawbox=x=0:y=452:w=960:h=28:color=${CREAM}:t=fill,\
drawbox=x=0:y=452:w=960:h=1:color=${PAPER_INK}:t=1,\
drawbox=x=0:y=479:w=960:h=1:color=${PAPER_INK}:t=1,\
drawtext=fontfile='${FRAUNCES}':text='${CAPTION}':fontcolor=${CREAM}:fontsize=27:x=(w-text_w)/2-20:y=352" \
  -frames:v 1 /tmp/tape_card_wall.png

# 2. composite: wall + portrait in the frame window + scrolling tape text + audio
ffmpeg -v error -y \
  -loop 1 -i /tmp/tape_card_wall.png \
  -i "$PORTRAIT" \
  -i "$AUDIO" \
  -filter_complex "\
[1:v]scale=214:286,crop=214:279:0:3[port];\
[0:v][port]overlay=353:43:shortest=1[base];\
[base]drawtext=fontfile='${PLEX}':text='${REPEATS}':fontcolor=${PAPER_INK}:fontsize=16:x=-t*30:y=${TAPE_Y}+4[out]" \
  -map "[out]" -map 2:a \
  -c:v libx264 -pix_fmt yuv420p -crf 20 -preset medium \
  -c:a aac -b:a 128k -shortest \
  "$OUT"

echo "composed: $OUT"
