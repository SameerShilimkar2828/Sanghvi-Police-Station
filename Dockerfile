FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production DB_PATH=/data/sanghvi.db PORT=3000 TRUST_PROXY=1
COPY package*.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY public ./public
VOLUME /data
EXPOSE 3000
CMD ["node", "server/index.js"]
