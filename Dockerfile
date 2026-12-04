# syntax=docker/dockerfile:1
#
#   docker build -t ottodev/gact-backend:latest .
#   docker push ottodev/gact-backend:latest

ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-alpine AS deps
WORKDIR /app
RUN apk add --no-cache python3 make g++
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS builder
WORKDIR /app
COPY . .
RUN npm run build

FROM node:${NODE_VERSION}-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

RUN addgroup -g 1001 -S nodejs \
	&& adduser -S -u 1001 -G nodejs nodejs \
	&& apk add --no-cache python3 make g++

COPY package.json package-lock.json ./
RUN npm ci --omit=dev \
	&& npm cache clean --force \
	&& apk del python3 make g++

COPY --from=builder /app/dist ./

RUN chown -R nodejs:nodejs /app
USER nodejs

EXPOSE 3000
CMD ["node", "main.js"]
