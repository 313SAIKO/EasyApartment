FROM alpine:3
RUN apk add --no-cache nftables ulogd ulogd-json rsyslog iproute2 wireguard-tools
COPY ruleset.nft ulogd.conf rsyslog.conf entrypoint.sh /etc/fw/
ENTRYPOINT ["/bin/sh", "/etc/fw/entrypoint.sh"]
