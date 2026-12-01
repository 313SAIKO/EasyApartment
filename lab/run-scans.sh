#!/usr/bin/env bash
# Vulnerability assessment of the lab. Output: lab/results/raw/ (full reports).
#   bash lab/run-scans.sh
set -euo pipefail
cd "$(dirname "$0")"
export MSYS_NO_PATHCONV=1
compose() { docker compose -f docker-compose.yml "$@"; }
RAW="$(pwd)/results/raw"
mkdir -p "$RAW"
NUCLEI=projectdiscovery/nuclei:v3.11.1
ZAP=zaproxy/zap-stable:2.17.1
compose --profile attack up -d attacker >/dev/null

echo "== Nmap: perimeter (internet -> firewall), full TCP range"
compose exec -T attacker nmap -Pn -sS -sV -p- --min-rate 2000 -oN /results/nmap-perimeter-full.txt 10.10.0.2 \
  | grep -E "^[0-9]+/tcp|Nmap done"

echo "== Nmap: from a compromised web server (DMZ) towards the data and SIEM zones"
docker run --rm --network container:easyapartment-lab-web-ns-1 -v "$RAW:/results" \
  easyapartment-lab-attacker nmap -Pn -sT -p 22,80,443,514,3000,5432,5601,9200,55000 \
  -oN /results/nmap-from-web.txt 10.10.20.10 10.10.40.10-12 | grep -E "report for|/tcp" | grep -v filtered || true
echo "(ports not listed above are filtered by the firewall)"

echo "== Nmap: from the API (DMZ), which may reach PostgreSQL only"
docker run --rm --network container:easyapartment-lab-api-ns-1 -v "$RAW:/results" \
  easyapartment-lab-attacker nmap -Pn -sT -p 22,5432,5601,9200,55000 \
  -oN /results/nmap-from-api.txt 10.10.20.10 10.10.40.10-12 | grep -E "report for|/tcp" | grep -v filtered || true

echo "== Nuclei: web app and API (templates downloaded outside the lab first)"
docker volume create easyapartment-lab-nuclei >/dev/null
docker run --rm -v easyapartment-lab-nuclei:/root/nuclei-templates "$NUCLEI" -update-templates -silent >/dev/null 2>&1 || true
docker run --rm --network easyapartment-lab_outside -v easyapartment-lab-nuclei:/root/nuclei-templates \
  -v "$RAW:/results" "$NUCLEI" -disable-update-check -silent -no-color \
  -u http://10.10.0.2:3001 -u http://10.10.0.2:3000/api/v1/health \
  -severity info,low,medium,high,critical -jsonl -o /results/nuclei.jsonl || true
echo "nuclei findings: $(wc -l < "$RAW/nuclei.jsonl" 2>/dev/null || echo 0)"

echo "== OWASP ZAP baseline (passive) against the web app"
docker run --rm --network easyapartment-lab_outside -v "$RAW:/zap/wrk:rw" "$ZAP" \
  zap-baseline.py -t http://10.10.0.2:3001/login -J zap-baseline.json -r zap-baseline.html -I | tail -1
ls -la "$RAW" | grep -E "zap|nuclei|nmap"
