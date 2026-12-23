# syntax=docker/dockerfile:1.7
# The landing page as a small, non-root Node server (Next.js standalone output).
ARG NODE_IMAGE=node:24-bookworm-slim

FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS build
# Baked in at build time (they end up in the browser code or the security headers).
ARG NEXT_PUBLIC_ROOT_DOMAIN=tavaro.in
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY=
ARG MEDIA_ORIGIN=https://media.tavaro.in
ENV NEXT_PUBLIC_ROOT_DOMAIN=$NEXT_PUBLIC_ROOT_DOMAIN \
    NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY \
    MEDIA_ORIGIN=$MEDIA_ORIGIN \
    NEXT_TELEMETRY_DISABLED=1
COPY . .
RUN npm run build

FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /app
# Coolify's HTTP healthcheck runs curl (or wget) inside the container.
RUN apt-get update \
  && apt-get install -y --no-install-recommends curl \
  && rm -rf /var/lib/apt/lists/*
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/robots.txt').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Runtime settings (not baked in): TAVARO_API_URL, TAVARO_API_KEY, TAVARO_SHARED_SECRET.
CMD ["node", "server.js"]
