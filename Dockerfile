FROM node:22-slim

WORKDIR /app

COPY backend/package.json ./
RUN npm install --production

COPY backend/src ./src

RUN mkdir -p /app/data

EXPOSE 3000

ENV NODE_ENV=production
ENV PORT=3000
ENV DB_PATH=/app/data/geo.db

CMD ["node", "src/index.js"]
