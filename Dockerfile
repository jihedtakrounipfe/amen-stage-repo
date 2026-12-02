# Engineering image for the isolated workspace.
# DOCKER_BUILD=1 enables Next.js standalone output. Vercel builds do not set it.

FROM node:22-bookworm-slim AS deps
WORKDIR /app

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

RUN npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs --home-dir /app --shell /usr/sbin/nologin nextjs

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

COPY --from=build --chown=nextjs:nodejs /app/public ./public
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build --chown=nextjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma

USER nextjs
EXPOSE 3000

CMD ["node", "server.js"]
