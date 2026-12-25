FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts
COPY scripts ./scripts
COPY web ./web
COPY licenses ./licenses
COPY engine ./engine
COPY server ./server
COPY test ./test
RUN npm run build && npm test && npm prune --omit=dev --ignore-scripts

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/engine ./engine
COPY --from=build /app/server ./server
COPY package.json ./
USER 1000:1000
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=4s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:8787/health').then(r=>process.exit(r.ok?0:1))"]
CMD ["node","server/start.mjs"]
