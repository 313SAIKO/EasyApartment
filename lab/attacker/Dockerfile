# "Internet" host for scans and attack simulation. Lives only in the outside zone.
FROM node:24-alpine
RUN apk add --no-cache nmap nmap-scripts curl postgresql16-client
WORKDIR /attack
COPY simulate.mjs ./
CMD ["sleep", "infinity"]
