#!/bin/bash
# Roda uma vez, no primeiro boot da EC2 (Amazon Linux 2023): instala Docker e o plugin compose.
set -euxo pipefail
dnf install -y docker tar gzip
systemctl enable --now docker
mkdir -p /usr/local/lib/docker/cli-plugins
curl -fsSL "https://github.com/docker/compose/releases/download/v2.32.4/docker-compose-linux-x86_64" \
  -o /usr/local/lib/docker/cli-plugins/docker-compose
chmod +x /usr/local/lib/docker/cli-plugins/docker-compose
mkdir -p /opt/lcb
