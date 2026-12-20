FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --chown=node:node server.js index.html ./
COPY --chown=node:node assets ./assets
COPY --chown=node:node models ./models

ENV HOST=0.0.0.0
ENV PORT=8080

EXPOSE 8080
USER node

CMD ["node", "server.js"]
