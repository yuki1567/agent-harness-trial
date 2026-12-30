FROM node:26.15.1-slim AS node

FROM node AS pnpm
WORKDIR /app
COPY package.json .
RUN npm install -g "$(node -p 'require("./package.json").packageManager')"

# 手元の開発用。自動実装のAIのコマンドも動かす
FROM pnpm AS dev
RUN apt-get update && apt-get install -y --no-install-recommends git \
  && rm -rf /var/lib/apt/lists/*
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
RUN npx -y "playwright@$(node -p 'require("./package.json").devDependencies["@playwright/test"]')" \
  install --with-deps --only-shell chromium \
  && rm -rf /var/lib/apt/lists/* /root/.npm
ENV E2E_OUTPUT_DIR=/tmp/test-results
USER node

# 本番用
FROM node AS base
ENV NODE_ENV=production
WORKDIR /app

FROM pnpm AS source
COPY . .

FROM source AS api-modules
RUN pnpm install --frozen-lockfile --prod --filter api...

FROM source AS web-source
RUN pnpm install --frozen-lockfile --filter web...

FROM base AS api
COPY --from=api-modules /app/node_modules node_modules
COPY --from=api-modules /app/packages packages
COPY --from=api-modules /app/apps/api apps/api
USER node
EXPOSE 3000
CMD ["node", "apps/api/src/server.ts"]

# SPA：APIが画面のファイルも配信する
FROM web-source AS spa-build
RUN WEB_SPA=true pnpm --filter web build

FROM api AS spa
COPY --from=spa-build /app/apps/web/dist/client apps/web/dist/client
ENV WEB_DIR=/app/apps/web/dist/client
