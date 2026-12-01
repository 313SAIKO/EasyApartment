#!/usr/bin/env bash
# Runs the lab attack scenario and collects the Wazuh alerts it raised.
#   bash lab/run-attacks.sh
# Output: lab/results/simulation.json (what was attempted) and
#         lab/results/alerts.json (what Wazuh detected).
set -euo pipefail
cd "$(dirname "$0")"
export MSYS_NO_PATHCONV=1
compose() { docker compose -f docker-compose.yml "$@"; }
mkdir -p results/raw
started=$(date -u +%Y-%m-%dT%H:%M:%S)

echo "== 1. Port scan of the firewall from the internet zone"
compose --profile attack up -d --build attacker >/dev/null
compose exec -T attacker nmap -Pn -sS -T4 --top-ports 200 -oN /results/nmap-perimeter.txt 10.10.0.2 >/dev/null
grep -E "^[0-9]+/tcp" results/raw/nmap-perimeter.txt || true

echo "== 2-6. Application attacks from the internet zone"
compose exec -T attacker node simulate.mjs

echo "== 7. Lateral movement: the web server (DMZ) tries the database (data zone)"
compose exec -T web node -e '
  const s = require("net").connect({ host: "10.10.20.10", port: 5432, timeout: 3000 });
  s.on("connect", () => { console.log("web -> db: CONNECTED (unexpected)"); s.destroy(); });
  s.on("timeout", () => { console.log("web -> db: blocked (timeout)"); s.destroy(); });
  s.on("error", (e) => console.log("web -> db: blocked (" + e.code + ")"));'

echo "== 8. Egress: the API (DMZ) tries to call out to the internet"
compose exec -T api node -e '
  fetch("http://1.1.1.1/", { signal: AbortSignal.timeout(3000) })
    .then(() => console.log("api -> internet: CONNECTED (unexpected)"))
    .catch(() => console.log("api -> internet: blocked"));'

echo "== 9. Management access: the SIEM dashboard without and with the VPN"
compose exec -T attacker sh -c 'curl -sk -m 5 -o /dev/null https://10.10.0.2:5601/ && echo "attacker -> dashboard: REACHED (unexpected)" || echo "attacker -> dashboard: blocked (no VPN)"'
compose --profile admin up -d --build admin >/dev/null
sleep 3
compose exec -T admin sh -c 'code=$(curl -sk -m 10 -o /dev/null -w "%{http_code}" https://10.10.40.12:5601/); echo "admin over WireGuard -> dashboard: HTTP $code"'

echo "== Waiting 20 s for logs to reach Wazuh"
sleep 20
compose exec -T wazuh-manager cat /var/ossec/logs/alerts/alerts.json > results/raw/alerts-all.json
node -e '
  const fs = require("fs");
  const since = process.argv[1];
  const alerts = fs.readFileSync("results/raw/alerts-all.json", "utf8").trim().split("\n")
    .map((line) => JSON.parse(line))
    .filter((a) => Number(a.rule.id) >= 100101 && a.timestamp.slice(0, 19) >= since.slice(0, 19).replace(" ", "T"));
  const summary = {};
  for (const a of alerts) {
    const key = a.rule.id;
    summary[key] ??= { rule: key, level: a.rule.level, mitre: a.rule.mitre?.id ?? [],
      count: 0, first: a.timestamp, example: a.rule.description };
    summary[key].count++;
  }
  const rows = Object.values(summary).sort((x, y) => x.first.localeCompare(y.first));
  fs.writeFileSync("results/alerts.json", JSON.stringify(rows, null, 2) + "\n");
  fs.copyFileSync("results/raw/simulation.json", "results/simulation.json");
  for (const r of rows) console.log(`${r.rule} L${r.level} x${r.count}  ${r.example}`);
' "$started"
