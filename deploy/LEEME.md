# Despliegue en una VM (Docker Compose)

Caddy sirve la web y emite el certificado HTTPS; el backend y la base de datos no se exponen a Internet.

## Primera vez (en la VM)

```bash
git clone https://github.com/Carlozinn/T-AAN.git
cd T-AAN
cp deploy/.env.ejemplo deploy/.env
nano deploy/.env            # rellenar los valores
docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build
```

La primera compilación tarda varios minutos (Maven y Angular).

## Actualizar

```bash
git pull
docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build
```

## Comprobar

```bash
docker compose -f deploy/docker-compose.yml ps
docker compose -f deploy/docker-compose.yml logs -f backend
```

## Respaldo

```bash
sh deploy/respaldo.sh
```

## Requisitos del dominio

El dominio (`DOMINIO` en `.env`) debe apuntar a la IP de la VM y los puertos 80 y 443 deben estar abiertos.
Agregarlo también como origen autorizado en Google Cloud (OAuth) y como dominio en Cloudflare Turnstile.
