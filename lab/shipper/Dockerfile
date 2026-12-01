# Log shipper: runs in the API's network namespace and forwards the API's
# security events (JSON lines) to the Wazuh manager through the firewall.
FROM alpine:3
RUN apk add --no-cache rsyslog
COPY rsyslog.conf /etc/rsyslog.conf
CMD ["rsyslogd", "-n", "-f", "/etc/rsyslog.conf"]
