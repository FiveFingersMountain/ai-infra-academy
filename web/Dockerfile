FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# API base injected at build time for the public site
ARG API_BASE_URL=http://localhost:8000
ARG ACADEMY_CONTACT_EMAIL=""
ARG ACADEMY_CONTACT_WECHAT=""
# Public site origin used by sitemap.xml / robots.txt (no trailing slash)
ARG SITE_URL=https://academy.example.com
ENV ACADEMY_CONTACT_EMAIL=$ACADEMY_CONTACT_EMAIL
ENV ACADEMY_CONTACT_WECHAT=$ACADEMY_CONTACT_WECHAT
ENV NEXT_PUBLIC_API_BASE_URL=$API_BASE_URL
ENV API_BASE_URL=$API_BASE_URL
ENV SITE_URL=$SITE_URL
ENV NEXT_PUBLIC_SITE_URL=$SITE_URL
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/node_modules ./node_modules
COPY package.json ./
COPY next.config.ts ./
EXPOSE 3000
CMD ["npm", "start"]
