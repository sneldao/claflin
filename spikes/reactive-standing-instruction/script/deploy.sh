#!/usr/bin/env bash
# Spike 2: deploy and exercise the standing-instruction mechanism on
# Lasna (Reactive testnet) + Base Sepolia. Testnet only, no real assets.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FORGE="$HOME/.foundry/bin/forge"
CAST="$HOME/.foundry/bin/cast"

: "${RPC_LASNA:=https://lasna-rpc.rnk.dev/}"
: "${RPC_BASE:=https://sepolia.base.org}"
: "${PK:?set PK to a funded Base Sepolia key}"

BASE_PROXY=0x476F44b11F5C942c58f4c8E3d0300E5710743585
BASE_FAUCET=0x2afaFD298b23b62760711756088F75B7409f5967
LASNA_SYSTEM=0x8888888888888888888888888888888888888888
BASE_CHAIN=84532

ADDR=$("$CAST" wallet address --private-key "$PK")
OUT="$ROOT/deployments.json"

say() { printf '\n== %s\n' "$*"; }
bal() { "$CAST" balance "$1" --rpc-url "$2" --ether; }
positive() { python3 -c 'import sys;print(1 if float(sys.argv[1])>0 else 0)' "$1"; }
addr_of() { grep -oE 'Deployed to: 0x[0-9a-fA-F]+' | awk '{print $3}'; }

# deploy <rpc> <path:Contract> [args...] [--value x]
deploy() {
  local rpc="$1" target="$2"; shift 2
  local value=() cargs=()
  while [ "$#" -gt 0 ]; do
    if [ "$1" = "--value" ]; then value=(--value "$2"); shift 2; continue; fi
    cargs+=("$1"); shift
  done
  local out
  if [ "${#cargs[@]}" -eq 0 ]; then
    out=$(cd "$ROOT" && "$FORGE" create --broadcast --rpc-url "$rpc" --private-key "$PK" "$target" ${value[@]+"${value[@]}"})
  else
    out=$(cd "$ROOT" && "$FORGE" create --broadcast --rpc-url "$rpc" --private-key "$PK" "$target" --constructor-args "${cargs[@]}" ${value[@]+"${value[@]}"})
  fi
  addr_of <<<"$out"
}

say "deployer $ADDR"
echo "base sepolia ETH: $(bal "$ADDR" "$RPC_BASE")"
echo "lasna lREACT:     $(bal "$ADDR" "$RPC_LASNA")"
[ "$(positive "$(bal "$ADDR" "$RPC_BASE")")" = "1" ] || { echo "no Base Sepolia ETH — fund $ADDR first"; exit 1; }

say "1. origin: MockVenue + MockStock on Base Sepolia"
VENUE=$(deploy "$RPC_BASE" src/MockVenue.sol:MockVenue)
STOCK=$(deploy "$RPC_BASE" src/MockVenue.sol:MockStock)
echo "venue=$VENUE stock=$STOCK"

VENUE_TOPIC=$("$CAST" keccak "VenueMark(uint256,uint256)")
FEED_TOPIC=$("$CAST" keccak "FeedMark(uint256,uint256)")

say "2. top up lREACT via the Reactive faucet (1 ETH -> 100 lREACT)"
if [ "$(positive "$(bal "$ADDR" "$RPC_LASNA")")" = "0" ]; then
  "$CAST" send --rpc-url "$RPC_BASE" --private-key "$PK" "$BASE_FAUCET" "request(address)" "$ADDR" --value 0.02ether >/dev/null
  for i in $(seq 1 30); do
    [ "$(positive "$(bal "$ADDR" "$RPC_LASNA")")" = "1" ] && break
    sleep 3
  done
fi
echo "lasna lREACT: $(bal "$ADDR" "$RPC_LASNA")"
[ "$(positive "$(bal "$ADDR" "$RPC_LASNA")")" = "1" ] || { echo "faucet did not deliver lREACT"; exit 1; }

say "3. reactive contract on Lasna"
FLOOR=90000000000000000000      # 90e18
MAX_EXIT=1000000000000000000    # 1e18
DIV_BPS=500                     # 5%
STALE=300                       # seconds
REACTIVE=$(deploy "$RPC_LASNA" src/StandingInstruction.sol:StandingInstruction \
  "$BASE_CHAIN" "$VENUE" "$VENUE_TOPIC" "$FEED_TOPIC" "$BASE_CHAIN" "$FLOOR" "$MAX_EXIT" "$DIV_BPS" "$STALE")
echo "reactive=$REACTIVE"

say "4. callback vault on Base Sepolia"
EXPIRY=$(( $(date +%s) + 604800 ))
VAULT=$(deploy "$RPC_BASE" src/MandateVault.sol:MandateVault \
  "$BASE_PROXY" "$REACTIVE" "$STOCK" "$ADDR" "$MAX_EXIT" "$EXPIRY")
echo "vault=$VAULT"

say "5. bind + fund"
"$CAST" send --rpc-url "$RPC_LASNA" --private-key "$PK" "$REACTIVE" "setRecipient(address)" "$VAULT" >/dev/null
"$CAST" send --rpc-url "$RPC_BASE" --private-key "$PK" "$STOCK" "mint(address,uint256)" "$VAULT" "$MAX_EXIT" >/dev/null
# Callback contracts are funded through the proxy, not by sending ETH to them:
# a plain transfer is balance, not reserves, and settles nothing on its own.
"$CAST" send --rpc-url "$RPC_BASE" --private-key "$PK" "$BASE_PROXY" "depositTo(address)" "$VAULT" --value 0.002ether >/dev/null
"$CAST" send --rpc-url "$RPC_LASNA" --private-key "$PK" "$LASNA_SYSTEM" "depositTo(address)" "$REACTIVE" --value 0.4ether >/dev/null
echo "lasna reserves: $("$CAST" call "$LASNA_SYSTEM" "reserves(address)(uint256)" "$REACTIVE" --rpc-url "$RPC_LASNA")"

python3 - "$OUT" <<PY
import json,sys
json.dump({
  "network":"testnet only","reactive_chain":5318007,"origin_chain":84532,
  "venue":"$VENUE","stock":"$STOCK","reactive":"$REACTIVE","vault":"$VAULT",
  "floor":"$FLOOR","max_exit":"$MAX_EXIT","divergence_bps":$DIV_BPS,"stale_after":$STALE
}, open(sys.argv[1],"w"), indent=2)
PY
say "wrote $OUT"
