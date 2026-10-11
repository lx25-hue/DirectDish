# -----------------------------------------------------------------------------
# Stage 1: Base image with OS libraries needed by Prisma & Node
# -----------------------------------------------------------------------------
FROM node:20-alpine AS base
WORKDIR /app
RUN apk add --no-cache openssl libc6-compat dumb-init

# -----------------------------------------------------------------------------
# Stage 2: Install dependencies
# -----------------------------------------------------------------------------
FROM base AS dependencies
WORKDIR /app

COPY package.json ./
# Install all dependencies (including devDependencies required for tsc build)
RUN npm install --legacy-peer-deps

# -----------------------------------------------------------------------------
# Stage 3: Builder (Generate Prisma client & compile TypeScript)
# -----------------------------------------------------------------------------
FROM base AS builder
WORKDIR /app

COPY --from=dependencies /app/node_modules ./node_modules
COPY package.json tsconfig.json ./
COPY prisma ./prisma

# Generate Prisma Client
RUN npx prisma generate

# Copy source code and compile TypeScript to dist/
COPY src ./src
RUN npm run build

# Remove development dependencies to keep production image minimal
RUN npm prune --production

# -----------------------------------------------------------------------------
# Stage 4: Production Runner (Non-root user)
# -----------------------------------------------------------------------------
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000

# Create unprivileged system user and group (non-root)
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 -G nodejs nodejs

# Copy production dependencies, compiled dist, and prisma files
COPY --from=builder --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nodejs:nodejs /app/dist ./dist
COPY --from=builder --chown=nodejs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nodejs:nodejs /app/package.json ./package.json
COPY --chown=nodejs:nodejs docker-entrypoint.sh ./docker-entrypoint.sh

RUN chmod +x ./docker-entrypoint.sh

# Switch to non-root user
USER nodejs

EXPOSE 4000

# Dumb-init ensures SIGTERM / SIGINT signals are forwarded to node for graceful shutdown
ENTRYPOINT ["/usr/bin/dumb-init", "--", "./docker-entrypoint.sh"]
CMD ["node", "dist/index.js"]
