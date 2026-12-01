# EasyApartment network lab

EasyApartment split into zones behind an nftables firewall with a WireGuard VPN for administrators, with the firewall's drop log and the API's security events in Wazuh 4.14. The lab includes an attack scenario and Nmap, Nuclei and OWASP ZAP scans.

Full write-up (Thai): [docs/security/network-lab.md](../docs/security/network-lab.md)

```sh
bash lab/setup.sh
docker compose -f lab/docker-compose.yml up -d --build
bash lab/run-attacks.sh
bash lab/run-scans.sh
```

| Path | Contents |
| --- | --- |
| `docker-compose.yml` | Zones, firewall, app, PostgreSQL and Wazuh |
| `firewall/` | nftables ruleset and NFLOG → ulogd → rsyslog forwarding |
| `shipper/` | Forwards the API security log to Wazuh |
| `wazuh/` | Config adapted from wazuh/wazuh-docker v4.14.11, decoder and detection rules |
| `admin/` | Administrator workstation that reaches the SIEM dashboard over WireGuard |
| `attacker/` | Container in the "internet" zone and its attack simulation |
| `results/` | Alerts and scan results from the run documented in the write-up |
