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

# WireGuard VPN for administrators (keys from lab/setup.sh).
[ -f /etc/wireguard/wg0.conf ] || { echo "missing /etc/wireguard/wg0.conf: run lab/setup.sh" >&2; exit 1; }
ip link add wg0 type wireguard
wg setconf wg0 /etc/wireguard/wg0.conf
ip addr add 10.10.50.1/24 dev wg0
ip link set wg0 up
echo 'define IF_VPN = "wg0"' >> /run/fw/ifaces.nft
cat /run/fw/ifaces.nft

nft -f /etc/fw/ruleset.nft
ulogd -d -c /etc/fw/ulogd.conf
rsyslogd -f /etc/fw/rsyslog.conf
echo "firewall ready"
touch /var/log/ulogd/firewall.json
exec tail -F /var/log/ulogd/firewall.json
