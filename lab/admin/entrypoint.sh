#!/bin/sh
set -eu
ip link add wg0 type wireguard
wg setconf wg0 /etc/wireguard/wg0.conf
ip addr add 10.10.50.2/32 dev wg0
ip link set wg0 up
ip route add 10.10.40.0/24 dev wg0
echo "VPN up"
exec sleep infinity
