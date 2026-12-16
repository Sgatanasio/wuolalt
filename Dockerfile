# One image for both Deployments:
#   web:    node build              (the default)
#   worker: node build/worker.js
#   catalogue: node build/load-catalogue.js <file.json | ->
#   administrator: node build/appoint-administrator.js <email>
#                  node build/revoke-administrator.js <email>
#   migrations: node_modules/.bin/prisma migrate deploy

FROM node:26-slim@sha256:d1bc497dd8ceb2b022365a924f667bca16d1cfe64079911ede70f426a8346818 AS base
RUN npm install --global pnpm@10.34.10
WORKDIR /app

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY . .
RUN pnpm exec svelte-kit sync && pnpm exec prisma generate && pnpm build

FROM base AS production-dependencies
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --prod

FROM node:26-slim@sha256:d1bc497dd8ceb2b022365a924f667bca16d1cfe64079911ede70f426a8346818
ENV NODE_ENV=production
# Room for a 50 MB PDF and the rest of the publishing form.
ENV BODY_SIZE_LIMIT=60M
WORKDIR /app
COPY --from=production-dependencies /app/node_modules ./node_modules
COPY --from=build /app/build ./build
COPY package.json prisma.config.ts ./
COPY prisma ./prisma
USER node
EXPOSE 3000
CMD ["node", "build"]
