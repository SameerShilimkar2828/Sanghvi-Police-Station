FROM node:22-bookworm-slim
# Build tools are needed if the SQLite native module has to be compiled during install.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production DB_PATH=/data/sanghvi.db PORT=3000 TRUST_PROXY=1
COPY package*.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY public ./public
VOLUME /data
EXPOSE 3000
CMD ["node", "server/index.js"]
