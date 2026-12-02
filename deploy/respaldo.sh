#!/bin/sh
# Respaldo de la base de datos. Uso (en el servidor, desde la raíz del repo):
#   sh deploy/respaldo.sh
# Deja un archivo comprimido en ~/respaldos y conserva los últimos 7.
set -e
mkdir -p "$HOME/respaldos"
ARCHIVO="$HOME/respaldos/taan-$(date +%Y%m%d-%H%M).sql.gz"
docker exec taan-db pg_dump -U taan taan | gzip > "$ARCHIVO"
ls -1t "$HOME"/respaldos/taan-*.sql.gz | tail -n +8 | xargs -r rm --
echo "Respaldo creado: $ARCHIVO"
