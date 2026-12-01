# Administrator workstation in the outside zone. Its only way into the SIEM
# zone is the WireGuard tunnel to the firewall.
FROM alpine:3
RUN apk add --no-cache wireguard-tools curl iproute2
COPY entrypoint.sh /entrypoint.sh
ENTRYPOINT ["/bin/sh", "/entrypoint.sh"]
