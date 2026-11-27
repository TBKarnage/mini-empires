FROM node:22-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

ARG VITE_PARENT_WEBHOOK_URL=""
ARG VITE_PARENT_EMAIL=""
ARG VITE_PARENT_PIN="1234"

ENV VITE_PARENT_WEBHOOK_URL=$VITE_PARENT_WEBHOOK_URL
ENV VITE_PARENT_EMAIL=$VITE_PARENT_EMAIL
ENV VITE_PARENT_PIN=$VITE_PARENT_PIN

RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
