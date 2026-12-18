#!/bin/sh
set -eu
umask 077

if [ "$#" -ne 3 ]; then
    echo "Usage: sh start.sh <listen-ip> <port> <public-https-url>" >&2
    exit 2
fi

app=$(CDPATH= cd "$(dirname "$0")" && pwd)
exec "$app/.venv/bin/python" "$app/server.py" \
    --host "$1" --port "$2" --public-url "$3" --secure-cookie \
    --data "$app/../data/onde.sqlite3" --sample "$app/de-mau-on-de.pdf"
