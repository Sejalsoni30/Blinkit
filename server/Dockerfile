FROM node:22-bookworm-slim AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:22-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=5000
ENV MONGOMS_DOWNLOAD_DIR=/app/.mongodb-binaries

# Install Debian glibc/TLS libraries required by MongoDB (for in-memory fallback & Atlas TLS)
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates libcurl4 libssl3 liblzma5 libatomic1 \
  && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci --omit=dev \
  && node -e "const { MongoBinary } = require('mongodb-memory-server'); const { execFileSync } = require('child_process'); MongoBinary.getPath().then((p) => { console.log('Pre-cached mongod:', p); execFileSync(p, ['--version'], { stdio: 'inherit' }); }).catch((err) => { console.error(err); process.exit(1); });"

COPY --from=builder /app/dist ./dist

EXPOSE 5000

CMD ["node", "dist/server.js"]
