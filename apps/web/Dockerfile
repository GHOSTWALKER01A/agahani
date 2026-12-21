# Multi-stage production container for @agahani/web
FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

FROM base AS builder
WORKDIR /app
COPY .npmrc package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/web/package.json ./apps/web/
RUN pnpm install --frozen-lockfile --filter @agahani/shared --filter @agahani/web

COPY packages/shared ./packages/shared
COPY apps/web ./apps/web

ARG API_URL=http://api:4000
ARG NEXT_PUBLIC_GI_AUTHORISED=false
ARG NEXT_PUBLIC_LEGAL_NAME=Agahani
ARG NEXT_PUBLIC_FSSAI_LICENCE=
ARG NEXT_PUBLIC_CONTACT_PHONE=
ARG NEXT_PUBLIC_WHATSAPP_NUMBER=919000000000
ARG NEXT_PUBLIC_CONTACT_EMAIL=hello@agahani.in
ARG NEXT_PUBLIC_EPR_REGISTRATION=
ARG NEXT_PUBLIC_GOOGLE_REVIEWS_URL=
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY=
ARG NEXT_PUBLIC_POUCH_TAKEBACK=false

ENV API_URL=$API_URL
ENV NEXT_PUBLIC_GI_AUTHORISED=$NEXT_PUBLIC_GI_AUTHORISED
ENV NEXT_PUBLIC_LEGAL_NAME=$NEXT_PUBLIC_LEGAL_NAME
ENV NEXT_PUBLIC_FSSAI_LICENCE=$NEXT_PUBLIC_FSSAI_LICENCE
ENV NEXT_PUBLIC_CONTACT_PHONE=$NEXT_PUBLIC_CONTACT_PHONE
ENV NEXT_PUBLIC_WHATSAPP_NUMBER=$NEXT_PUBLIC_WHATSAPP_NUMBER
ENV NEXT_PUBLIC_CONTACT_EMAIL=$NEXT_PUBLIC_CONTACT_EMAIL
ENV NEXT_PUBLIC_EPR_REGISTRATION=$NEXT_PUBLIC_EPR_REGISTRATION
ENV NEXT_PUBLIC_GOOGLE_REVIEWS_URL=$NEXT_PUBLIC_GOOGLE_REVIEWS_URL
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY
ENV NEXT_PUBLIC_POUCH_TAKEBACK=$NEXT_PUBLIC_POUCH_TAKEBACK
ENV NEXT_OUTPUT=standalone
ENV NEXT_TELEMETRY_DISABLED=1

RUN pnpm --filter @agahani/shared build && pnpm --filter @agahani/web build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

RUN addgroup -S nodejs && adduser -S nextjs -G nodejs

COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/ >/dev/null || exit 1

CMD ["node", "apps/web/server.js"]
