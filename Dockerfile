# syntax=docker/dockerfile:1

FROM node:22-bookworm AS build

WORKDIR /app
ENV CI=true

COPY package.json package-lock.json ./
COPY client/package.json client/package.json
COPY server/package.json server/package.json
COPY shared/package.json shared/package.json
RUN npm ci
RUN ROLLUP_VERSION="$(node -p "require('./node_modules/rollup/package.json').version")" \
    && LIGHTNINGCSS_VERSION="$(node -p "require('./node_modules/lightningcss/package.json').version")" \
    && TAILWIND_OXIDE_VERSION="$(node -p "require('./node_modules/@tailwindcss/oxide/package.json').version")" \
    && npm install --no-save \
      "@rollup/rollup-linux-x64-gnu@${ROLLUP_VERSION}" \
      "lightningcss-linux-x64-gnu@${LIGHTNINGCSS_VERSION}" \
      "@tailwindcss/oxide-linux-x64-gnu@${TAILWIND_OXIDE_VERSION}"

COPY . .
RUN npm run build
RUN npm prune --omit=dev && mkdir -p server/node_modules

FROM node:22-bookworm-slim AS runtime

ENV NODE_ENV=production
ENV PORT=4000
WORKDIR /app

COPY --from=build --chown=node:node /app/package.json /app/package-lock.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/shared/package.json ./shared/package.json
COPY --from=build --chown=node:node /app/shared/dist ./shared/dist
COPY --from=build --chown=node:node /app/server/package.json ./server/package.json
COPY --from=build --chown=node:node /app/server/dist ./server/dist
COPY --from=build --chown=node:node /app/server/node_modules ./server/node_modules
COPY --from=build --chown=node:node /app/client/dist ./client/dist

USER node
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server/dist/index.js"]
