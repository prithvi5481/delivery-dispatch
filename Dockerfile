# Development image. Production stages are added in Milestone 2.
FROM node:26.13.0-slim AS dev

ENV NODE_ENV=development

# `nest start --watch` stops the old process on every code change with a helper
# that needs the `ps` command, which the slim Node image does not include.
RUN apt-get update \
    && apt-get install -y --no-install-recommends procps \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
RUN chown node:node /app
USER node

# Install dependencies first so Docker caches this layer until package files change.
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci

COPY --chown=node:node . .

CMD ["npm", "run", "start:dev"]
