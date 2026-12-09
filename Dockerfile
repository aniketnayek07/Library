# ============================================================================
# ANNOTATED: the repository Dockerfile
# This file builds the production image and runs the backend.
# ============================================================================

# Use Docker's modern syntax.
# syntax=docker/dockerfile:1

# Start with Node 22 on Debian Bookworm and name this stage "build".
FROM node:22-bookworm AS build

# Set the working directory inside the image.
WORKDIR /app

# Tell tools they are running in CI mode.
ENV CI=true

# Copy the root package files first so Docker can cache dependency installs.
COPY package.json package-lock.json ./

# Copy each workspace package.json.
COPY client/package.json client/package.json
COPY server/package.json server/package.json
COPY shared/package.json shared/package.json

# Install exact dependencies from the lockfile.
RUN npm ci

# Read the installed versions of Rollup, Lightning CSS, and Tailwind Oxide,
# then install the Linux-native binaries that a Windows-generated lockfile
# may not include.
RUN ROLLUP_VERSION="$(node -p "require('./node_modules/rollup/package.json').version")" \
    && LIGHTNINGCSS_VERSION="$(node -p "require('./node_modules/lightningcss/package.json').version")" \
    && TAILWIND_OXIDE_VERSION="$(node -p "require('./node_modules/@tailwindcss/oxide/package.json').version")" \
    && npm install --no-save \
      "@rollup/rollup-linux-x64-gnu@${ROLLUP_VERSION}" \
      "lightningcss-linux-x64-gnu@${LIGHTNINGCSS_VERSION}" \
      "@tailwindcss/oxide-linux-x64-gnu@${TAILWIND_OXIDE_VERSION}"

# Copy the rest of the source code.
COPY . .

# Build shared, server, and client.
RUN npm run build

# Remove development dependencies and ensure the server workspace folder exists.
RUN npm prune --omit=dev && mkdir -p server/node_modules

# Start a fresh, smaller runtime image.
FROM node:22-bookworm-slim AS runtime

# Run in production mode.
ENV NODE_ENV=production

# Set a default port.
ENV PORT=4000

# Set the working directory.
WORKDIR /app

# Copy only the production package files.
COPY --from=build --chown=node:node /app/package.json /app/package-lock.json ./

# Copy production node_modules.
COPY --from=build --chown=node:node /app/node_modules ./node_modules

# Copy the shared package manifest and build output.
COPY --from=build --chown=node:node /app/shared/package.json ./shared/package.json
COPY --from=build --chown=node:node /app/shared/dist ./shared/dist

# Copy the server manifest and build output.
COPY --from=build --chown=node:node /app/server/package.json ./server/package.json
COPY --from=build --chown=node:node /app/server/dist ./server/dist
COPY --from=build --chown=node:node /app/server/node_modules ./server/node_modules

# Copy the built frontend.
COPY --from=build --chown=node:node /app/client/dist ./client/dist

# Run as the non-root "node" user.
USER node

# Document the port the app listens on.
EXPOSE 4000

# Ask the health endpoint every 30 seconds whether the app is healthy.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Start the compiled server.
CMD ["node", "server/dist/index.js"]
