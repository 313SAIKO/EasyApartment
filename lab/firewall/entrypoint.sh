#!/bin/sh
# Lab firewall: routes between the zones, enforces ruleset.nft and sends every
# dropped packet (NFLOG group 1 -> ulogd JSON -> rsyslog) to the Wazuh manager.
set -eu

# Docker names interfaces eth0..ethN in attach order; find each zone by subnet.
iface_for() {
  ip -o -4 addr show | awk -v prefix="$1" 'index($4, prefix) == 1 { print $2; exit }'
}
mkdir -p /run/fw /var/log/ulogd /var/lib/rsyslog
: > /run/fw/ifaces.nft
for zone in OUTSIDE:10.10.0. DMZ:10.10.10. DATA:10.10.20. SIEM:10.10.40.; do
  name=${zone%%:*}
  dev=$(iface_for "${zone#*:}")
  [ -n "$dev" ] || { echo "no interface in ${zone#*:}0/24" >&2; exit 1; }
  echo "define IF_$name = \"$dev\"" >> /run/fw/ifaces.nft
done
cat /run/fw/ifaces.nft

nft -f /etc/fw/ruleset.nft
ulogd -d -c /etc/fw/ulogd.conf
rsyslogd -f /etc/fw/rsyslog.conf
echo "firewall ready"
touch /var/log/ulogd/firewall.json
exec tail -F /var/log/ulogd/firewall.json
