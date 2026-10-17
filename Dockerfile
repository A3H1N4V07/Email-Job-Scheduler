# Backend image for Render (API + BullMQ worker)
FROM node:22-slim

# Prisma needs OpenSSL
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY backend/package*.json ./
RUN npm ci

COPY backend/ ./
RUN npm run build

# Runs database migrations, then starts the server
CMD ["npm", "start"]
