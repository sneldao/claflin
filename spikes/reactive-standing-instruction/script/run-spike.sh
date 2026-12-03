#!/usr/bin/env bash
# Exercise the deployed spike and measure what the design note could not.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CAST="$HOME/.foundry/bin/cast"
: "${RPC_LASNA:=https://lasna-rpc.rnk.dev/}"
: "${RPC_BASE:=https://sepolia.base.org}"
: "${PK:?set PK}"

j() { python3 -c "import json,sys;d=json.load(sys.stdin);print(d$1)"; }
VENUE=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["venue"])' "$ROOT/deployments.json")
STOCK=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["stock"])' "$ROOT/deployments.json")
REACTIVE=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["reactive"])' "$ROOT/deployments.json")
VAULT=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["vault"])' "$ROOT/deployments.json")
ME=$("$CAST" wallet address --private-key "$PK")

say() { printf '\n== %s\n' "$*"; }
send() { "$CAST" send --rpc-url "$RPC_BASE" --private-key "$PK" "$VENUE" "$1" "$2" --json | j '["transactionHash"]'; }
block_ts() { "$CAST" block --rpc-url "$RPC_BASE" "$1" --json | j '["timestamp"]' | xargs printf '%d\n'; }
receipt_block() { "$CAST" receipt "$1" --rpc-url "$RPC_BASE" --json | j '["blockNumber"]' | xargs printf '%d\n'; }
exit_count() { "$CAST" call "$VAULT" "exitCount()(uint256)" --rpc-url "$RPC_BASE" | awk '{print $1}'; }
wait_exits() {
  local want="$1"
  for i in $(seq 1 40); do
    [ "$(exit_count)" = "$want" ] && return 0
    sleep 3
  done
  return 1
}

say "case 1 — healthy mark (above floor, no divergence): expect no callback"
send "publishFeed(uint256)" 100000000000000000000 >/dev/null
send "publishVenue(uint256)" 101000000000000000000 >/dev/null
sleep 25
echo "vault exits:    $(exit_count)"
echo "reactive fired: $("$CAST" call "$REACTIVE" "fired()(bool)" --rpc-url "$RPC_LASNA")"

say "case 2 — venue mark at the floor: expect one callback"
ORIGIN_TX=$(send "publishVenue(uint256)" 89000000000000000000)
ORIGIN_BLOCK=$(receipt_block "$ORIGIN_TX")
ORIGIN_TS=$(block_ts "$ORIGIN_BLOCK")
echo "origin tx $ORIGIN_TX (block $ORIGIN_BLOCK, ts $ORIGIN_TS)"

if ! wait_exits 1; then echo "FAIL: no callback within 120s"; exit 1; fi

CB_TX=$("$CAST" logs --rpc-url "$RPC_BASE" --address "$VAULT" --from-block "$ORIGIN_BLOCK" --to-block latest --json \
  | python3 -c 'import json,sys;e=[x for x in json.load(sys.stdin) if x["transactionHash"]];print(e[-1]["transactionHash"])')
CB_BLOCK=$(receipt_block "$CB_TX")
CB_TS=$(block_ts "$CB_BLOCK")

echo "callback tx $CB_TX (block $CB_BLOCK, ts $CB_TS)"
echo "end-to-end latency: $((CB_TS - ORIGIN_TS))s (origin block -> callback block)"
echo "reason (0=floor,1=divergence,2=stale): $("$CAST" call "$REACTIVE" "lastReason()(uint256)" --rpc-url "$RPC_LASNA")"
echo "last exit price:   $("$CAST" call "$VAULT" "lastExitPrice()(uint256)" --rpc-url "$RPC_BASE")"
echo "client stock:      $("$CAST" call "$STOCK" "balanceOf(address)(uint256)" "$ME" --rpc-url "$RPC_BASE")"
echo "vault stock left:  $("$CAST" call "$STOCK" "balanceOf(address)(uint256)" "$VAULT" --rpc-url "$RPC_BASE")"

say "case 3 — same mandate, second breach: expect no second exit"
send "publishVenue(uint256)" 50000000000000000000 >/dev/null
sleep 20
echo "vault exits: $("$CAST" call "$VAULT" "exitCount()(uint256)" --rpc-url "$RPC_BASE")"

say "economics"
echo "reactive reserves (lREACT): $("$CAST" call 0x8888888888888888888888888888888888888888 "reserves(address)(uint256)" "$REACTIVE" --rpc-url "$RPC_LASNA")"
echo "reactive debt:              $("$CAST" call 0x8888888888888888888888888888888888888888 "debt(address)(uint256)" "$REACTIVE" --rpc-url "$RPC_LASNA")"
echo "vault reserves (ETH):       $("$CAST" call 0x476F44b11F5C942c58f4c8E3d0300E5710743585 "reserves(address)(uint256)" "$VAULT" --rpc-url "$RPC_BASE")"
echo "vault debt:                 $("$CAST" call 0x476F44b11F5C942c58f4c8E3d0300E5710743585 "debt(address)(uint256)" "$VAULT" --rpc-url "$RPC_BASE")"
