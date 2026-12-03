#!/usr/bin/env bash
# The hardest open question: can "nothing happened" trigger enforcement?
# One venue mark, then silence. A Cron100 heartbeat should fire the stale path.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FORGE="$HOME/.foundry/bin/forge"
CAST="$HOME/.foundry/bin/cast"
: "${RPC_LASNA:=https://lasna-rpc.rnk.dev/}"
: "${RPC_BASE:=https://sepolia.base.org}"
: "${PK:?set PK}"

BASE_PROXY=0x476F44b11F5C942c58f4c8E3d0300E5710743585
LASNA_SYSTEM=0x8888888888888888888888888888888888888888
BASE_CHAIN=84532
ADDR=$("$CAST" wallet address --private-key "$PK")

j() { python3 -c "import json,sys;d=json.load(sys.stdin);print(d$1)"; }
deploy() {
  local rpc="$1" target="$2"; shift 2
  ( cd "$ROOT" && "$FORGE" create --broadcast --rpc-url "$rpc" --private-key "$PK" "$target" --constructor-args "$@" 2>/dev/null \
    | grep -oE 'Deployed to: 0x[0-9a-fA-F]+' | awk '{print $3}' )
}

VENUE=0xd137e4892FA148115fEcCf6d12fD7fe4a8e2CBB9
STOCK=0xA17d768c576f13c2072c393EED1B7238aa8d5d71
VENUE_TOPIC=$("$CAST" keccak "VenueMark(uint256,uint256)")
FEED_TOPIC=$("$CAST" keccak "FeedMark(uint256,uint256)")
MAX_EXIT=1000000000000000000
STALE=120

echo "== deploy a fresh mandate with a 120s staleness bound"
REACTIVE=$(deploy "$RPC_LASNA" src/StandingInstruction.sol:StandingInstruction \
  "$BASE_CHAIN" "$VENUE" "$VENUE_TOPIC" "$FEED_TOPIC" "$BASE_CHAIN" 90000000000000000000 "$MAX_EXIT" 500 "$STALE")
EXPIRY=$(( $(date +%s) + 86400 ))
VAULT=$(deploy "$RPC_BASE" src/MandateVault.sol:MandateVault \
  "$BASE_PROXY" "$REACTIVE" "$STOCK" "$ADDR" "$MAX_EXIT" "$EXPIRY")
echo "reactive=$REACTIVE vault=$VAULT"

"$CAST" send --rpc-url "$RPC_LASNA" --private-key "$PK" "$REACTIVE" "setRecipient(address)" "$VAULT" >/dev/null
"$CAST" send --rpc-url "$RPC_BASE" --private-key "$PK" "$STOCK" "mint(address,uint256)" "$VAULT" "$MAX_EXIT" >/dev/null
"$CAST" send --rpc-url "$RPC_LASNA" --private-key "$PK" "$LASNA_SYSTEM" "depositTo(address)" "$REACTIVE" --value 0.4ether >/dev/null
"$CAST" send --rpc-url "$RPC_BASE" --private-key "$PK" "$BASE_PROXY" "depositTo(address)" "$VAULT" --value 0.002ether >/dev/null

R0=$("$CAST" call "$LASNA_SYSTEM" "reserves(address)(uint256)" "$REACTIVE" --rpc-url "$RPC_LASNA")
echo "reserves after funding: $R0"

echo "== one healthy mark, then silence"
TX=$("$CAST" send --rpc-url "$RPC_BASE" --private-key "$PK" "$VENUE" "publishVenue(uint256)" 100000000000000000000 --json | j '["transactionHash"]')
BN=$("$CAST" receipt "$TX" --rpc-url "$RPC_BASE" --json | j '["blockNumber"]' | xargs printf '%d\n')
T0=$("$CAST" block --rpc-url "$RPC_BASE" "$BN" --json | j '["timestamp"]' | xargs printf '%d\n')
echo "last venue event at ts $T0"

echo "== waiting for the heartbeat to notice (up to 7 min)"
for i in $(seq 1 70); do
  N=$("$CAST" call "$VAULT" "exitCount()(uint256)" --rpc-url "$RPC_BASE" | awk '{print $1}')
  [ "$N" = "1" ] && break
  sleep 6
done

echo "exits:            $N"
echo "reason (expect 2): $("$CAST" call "$REACTIVE" "lastReason()(uint256)" --rpc-url "$RPC_LASNA")"
echo "observed staleness: $("$CAST" call "$REACTIVE" "observedStaleness()(uint256)" --rpc-url "$RPC_LASNA")"
echo "reserves after:   $("$CAST" call "$LASNA_SYSTEM" "reserves(address)(uint256)" "$REACTIVE" --rpc-url "$RPC_LASNA")"
echo "client stock:     $("$CAST" call "$STOCK" "balanceOf(address)(uint256)" "$ADDR" --rpc-url "$RPC_BASE")"
