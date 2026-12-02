# Web: se compila con Angular dentro de Docker y se copia a la imagen de Caddy.
FROM node:26-slim AS web
WORKDIR /repo
ENV NODE_OPTIONS=--max-old-space-size=2048
COPY package.json package-lock.json ./
COPY taan-web/package.json taan-web/
COPY taan-app/package.json taan-app/
RUN npm ci
COPY taan-comun taan-comun
COPY taan-web taan-web
RUN npm run build -w taan-web

FROM caddy:2
COPY --from=web /repo/dist/taan-web/browser /srv/web
COPY deploy/Caddyfile /etc/caddy/Caddyfile
