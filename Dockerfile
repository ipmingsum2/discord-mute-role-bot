FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --chown=node:node src ./src
RUN mkdir -p /app/data && chown -R node:node /app

USER node

ENV NODE_ENV=production \
    CONFIG_PATH=/app/data/config.json

VOLUME ["/app/data"]

CMD ["node", "src/index.js"]
