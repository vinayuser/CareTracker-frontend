# Production build served by nginx inside Docker.
#
# Quick start:
#   cp .env.docker.example .env.docker
#   nano .env.docker                    # set VITE_API_BASE_URL
#   docker compose --env-file .env.docker up -d --build
#
# Or manual build:
#   docker build -t caretracker-admin \
#     --build-arg VITE_API_BASE_URL=https://your-api.com/api .

FROM node:24-alpine AS build

WORKDIR /app

# Empty = use window.location.origin + /api/api (works on IP or domain)
ARG VITE_API_BASE_URL=
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

# Stripe publishable key only (never bake sk_ keys into the image)
ARG VITE_STRIPE_PUBLISHABLE_KEY=
ENV VITE_STRIPE_PUBLISHABLE_KEY=$VITE_STRIPE_PUBLISHABLE_KEY

# Google Maps browser key (Places + Maps JS)
ARG VITE_GOOGLE_MAPS_API_KEY=
ENV VITE_GOOGLE_MAPS_API_KEY=$VITE_GOOGLE_MAPS_API_KEY

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 5173

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:5173/ > /dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]
