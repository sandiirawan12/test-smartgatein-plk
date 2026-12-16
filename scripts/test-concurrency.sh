#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://localhost:8000}"
PARALLEL_COUNT="${2:-10}"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

echo "1. Creating fresh PENDING ticket at ${BASE_URL}/api/tickets ..."
RAND_NUM=$((1000000 + RANDOM % 8999999))
CREATE_RESP="$(curl -sS -X POST "${BASE_URL}/api/tickets" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json" \
  -d "{\"container_number\":\"RACE${RAND_NUM}\",\"plate_number\":\"B 8888 CON\",\"driver_name\":\"Parallel Tester\",\"cargo_type\":\"FCL 40FT\"}")"

TICKET_CODE="$(echo "$CREATE_RESP" | grep -oE '"ticket_code":"[^"]+"' | head -n1 | cut -d'"' -f4)"
if [ -z "$TICKET_CODE" ]; then
  echo "Failed to create ticket: $CREATE_RESP"
  exit 1
fi
echo "   Created ticket: $TICKET_CODE"

echo "2. Firing ${PARALLEL_COUNT} parallel POST /api/gate/scan requests..."
for i in $(seq 1 "$PARALLEL_COUNT"); do
  curl -s -o "$TMP_DIR/body_$i.json" -w "%{http_code}" \
    -X POST "${BASE_URL}/api/gate/scan" \
    -H "Content-Type: application/json" \
    -H "Accept: application/json" \
    -d "{\"ticket_code\":\"${TICKET_CODE}\",\"gate_lane\":\"GATE-IN-01\"}" \
    > "$TMP_DIR/code_$i.txt" &
done
wait

OK_COUNT=0
CONFLICT_COUNT=0
for i in $(seq 1 "$PARALLEL_COUNT"); do
  CODE="$(cat "$TMP_DIR/code_$i.txt")"
  printf "   Request #%02d -> HTTP %s\n" "$i" "$CODE"
  if [ "$CODE" = "200" ]; then
    OK_COUNT=$((OK_COUNT + 1))
  elif [ "$CODE" = "409" ]; then
    CONFLICT_COUNT=$((CONFLICT_COUNT + 1))
  fi
done

echo ""
echo "Summary: 200 OK = ${OK_COUNT} | 409 Conflict = ${CONFLICT_COUNT} | Total = ${PARALLEL_COUNT}"

if [ "$OK_COUNT" -eq 1 ] && [ "$CONFLICT_COUNT" -eq $((PARALLEL_COUNT - 1)) ]; then
  echo "PASS: Pessimistic locking prevented double-scan!"
  exit 0
else
  echo "FAIL: Unexpected concurrency result!"
  exit 1
fi
