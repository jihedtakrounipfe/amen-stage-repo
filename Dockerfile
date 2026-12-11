# Engineering image for the isolated workspace.
# DOCKER_BUILD=1 enables Next.js standalone output. Vercel builds do not set it.
#
# Image de base conservee : node:22-bookworm-slim.
# Releve du 2026-12-03 : Node 22.23.5, digest
# sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb,
# image creee le 2026-11-24. npm embarque cross-spawn 7.0.6 (CVE-2026-137199).
# Aucune publication officielle Node 22 posterieure au correctif cross-spawn 7.1.0
# (2026-11-28). La prochaine serie de securite Node est annoncee pour le 2026-12-09
# et n'est pas encore disponible. Ne pas monter de version majeure.
# Exception temporaire, ce CVE seulement, a revoir le 2027-03-03.
# Les autres CVE restent visibles et bloquants s'ils sont critiques.

FROM node:22-bookworm-slim AS deps
WORKDIR /app

# Les paquets suivent l'instantane Debian de l'image de base, sans figer une version vulnerable.
# hadolint ignore=DL3008
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json .npmrc ./
COPY prisma ./prisma

# prisma generate reads DATABASE_URL but does not connect during this stage.
ENV DATABASE_URL="mysql://fyp_engineering:unused@127.0.0.1:3306/fyp_engineering"

RUN npm ci --no-audit --no-fund

FROM node:22-bookworm-slim AS build
WORKDIR /app

# Les paquets suivent l'instantane Debian de l'image de base, sans figer une version vulnerable.
# hadolint ignore=DL3008
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV DOCKER_BUILD=1
ENV NEXT_TELEMETRY_DISABLED=1
ENV DATABASE_URL="mysql://build:unused@127.0.0.1:3306/build"
ENV NODE_OPTIONS="--max-old-space-size=4096"

# Next.js inlines NEXT_PUBLIC_* and middleware env at build time.
# These are local engineering URLs, not secrets. Production defaults stay in source.
ARG NEXT_PUBLIC_AMEN_GROUP_URL=http://127.0.0.1:3000
ARG NEXT_PUBLIC_FCR_URL=http://fcr.localhost:3000
ARG NEXT_PUBLIC_SHOP_URL=http://shop.localhost:3000
ARG NEXT_PUBLIC_GROS_URL=http://shop.localhost:3000
ARG NEXT_PUBLIC_CARS_URL=http://cars.localhost:3000
ARG NEXT_PUBLIC_TRITONIS_SHOP_URL=http://shop.tritonis.localhost:3000
ARG NEXT_PUBLIC_TRADING_URL=http://127.0.0.1:3000
ARG NEXT_PUBLIC_TRADING_PUBLIC_URL=http://127.0.0.1:3000/trading
ARG FCR_DOMAIN=fcr.localhost
ARG SHOP_DOMAIN=shop.localhost
ARG CARS_DOMAIN=cars.localhost
ARG OPS_DOMAIN=app.localhost
ARG TRITONIS_SHOP_DOMAIN=shop.tritonis.localhost
ENV NEXT_PUBLIC_AMEN_GROUP_URL=$NEXT_PUBLIC_AMEN_GROUP_URL \
    NEXT_PUBLIC_FCR_URL=$NEXT_PUBLIC_FCR_URL \
    NEXT_PUBLIC_SHOP_URL=$NEXT_PUBLIC_SHOP_URL \
    NEXT_PUBLIC_GROS_URL=$NEXT_PUBLIC_GROS_URL \
    NEXT_PUBLIC_CARS_URL=$NEXT_PUBLIC_CARS_URL \
    NEXT_PUBLIC_TRITONIS_SHOP_URL=$NEXT_PUBLIC_TRITONIS_SHOP_URL \
    NEXT_PUBLIC_TRADING_URL=$NEXT_PUBLIC_TRADING_URL \
    NEXT_PUBLIC_TRADING_PUBLIC_URL=$NEXT_PUBLIC_TRADING_PUBLIC_URL \
    FCR_DOMAIN=$FCR_DOMAIN \
    SHOP_DOMAIN=$SHOP_DOMAIN \
    CARS_DOMAIN=$CARS_DOMAIN \
    OPS_DOMAIN=$OPS_DOMAIN \
    TRITONIS_SHOP_DOMAIN=$TRITONIS_SHOP_DOMAIN

# next/font telecharge les polices Google. Une coupure reseau interrompt ce RUN.
RUN npm run build || npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app

# Les paquets suivent l'instantane Debian de l'image de base, sans figer une version vulnerable.
# hadolint ignore=DL3008
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs --home-dir /app --shell /usr/sbin/nologin nextjs \
  && mkdir -p /app/.next/cache /tmp \
  && chown -R nextjs:nodejs /app /tmp

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
# Defauts runtime engineering (surcharges par compose / .env.docker).
# SECURITY_HSTS=false : conteneur HTTP local. SECURITY_LOG_SALT doit venir de l'env.
ENV SECURITY_HSTS=false

COPY --from=build --chown=nextjs:nodejs /app/public ./public
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build --chown=nextjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma

# Les en-tetes (lib/security-headers.js via next.config.js) sont figes au build.
# Verifier avant rebuild: node scripts/prepare-engineering-image.mjs

USER 1001
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=25s --retries=8 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then(async (r)=>{process.exit((r.status===200)&&(await r.json()).status==='ok'?0:1)}).catch(()=>process.exit(1))"]

CMD ["node", "server.js"]
