#!/bin/sh
# Smoke-tests a running gateway (openspec add-mcp-gateway, deploy-hosted-gateway):
#   deploy/smoke-test.sh http://127.0.0.1:8080
# Checks the health route, an MCP initialize, the tool list, one project and two
# checks that start Chromium.
set -eu
BASE="$1"
curl -fsS "$BASE/healthz" | grep -q '"ok":true'
H='content-type: application/json'
A='accept: application/json, text/event-stream'
init='{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"smoke","version":"1"}}}'
headers=$(curl -fsS -D - -o /dev/null -X POST "$BASE/mcp" -H "$H" -H "$A" -d "$init")
sid=$(echo "$headers" | tr -d '\r' | sed -n 's/^[Mm]cp-[Ss]ession-[Ii]d: *//p')
[ -n "$sid" ] || { echo "no Mcp-Session-Id in the initialize response"; exit 1; }
curl -fsS -o /dev/null -X POST "$BASE/mcp" -H "$H" -H "$A" -H "mcp-session-id: $sid" -d '{"jsonrpc":"2.0","method":"notifications/initialized"}'
tools=$(curl -fsS -X POST "$BASE/mcp" -H "$H" -H "$A" -H "mcp-session-id: $sid" -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}')
echo "$tools" | grep -q 'start_feima_design_project' || { echo "start_feima_design_project is not listed"; exit 1; }
if echo "$tools" | grep -q '"name":"set_feima_design_workspace"'; then echo "a local-only tool is listed"; exit 1; fi
started=$(curl -fsS -X POST "$BASE/mcp" -H "$H" -H "$A" -H "mcp-session-id: $sid" \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"start_feima_design_project","arguments":{"title":"smoke"}}}')
echo "$started" | grep -q 'odp_' || { echo "start_feima_design_project returned no handle: $started"; exit 1; }
# A real browser run: a check needs Chromium to start (and, with tini as PID 1, leaves no zombies behind).
project=$(echo "$started" | grep -o 'odp_[0-9a-f]*' | head -n 1)
call() {
  curl -fsS -X POST "$BASE/mcp" -H "$H" -H "$A" -H "mcp-session-id: $sid" \
    -d "{\"jsonrpc\":\"2.0\",\"id\":$1,\"method\":\"tools/call\",\"params\":{\"name\":\"$2\",\"arguments\":$3}}"
}
call 4 use_feima_design_managed_workspace "{\"project\":\"$project\",\"name\":\"smoke\"}" >/dev/null
page='<!doctype html><html><head><meta charset=utf-8><title>Smoke</title></head><body><h1>Smoke test</h1></body></html>'
call 5 write_feima_design_file "{\"project\":\"$project\",\"path\":\"smoke/smoke.html\",\"content\":\"$page\"}" | grep -q 'Wrote' || { echo "write_feima_design_file failed"; exit 1; }
call 6 register_feima_design_artifact "{\"project\":\"$project\",\"entryPath\":\"smoke/smoke.html\",\"kind\":\"html\",\"title\":\"Smoke\"}" >/dev/null
for i in 1 2; do
  checked=$(call "$((6 + i))" check_feima_design_artifact "{\"project\":\"$project\",\"entryPath\":\"smoke/smoke.html\",\"maxImages\":0,\"states\":false}")
  if echo "$checked" | grep -q 'Check failed'; then echo "the check could not render (is Chromium starting?): $checked"; exit 1; fi
done
sleep 1
zombies=$(curl -fsS "$BASE/healthz" | sed -n 's/.*"zombies":\([0-9]*\).*/\1/p')
if [ -n "$zombies" ] && [ "$zombies" -gt 0 ]; then echo "$zombies unreaped processes after two checks: run the gateway under an init (tini, or docker run --init)"; exit 1; fi
echo "gateway OK at $BASE"
