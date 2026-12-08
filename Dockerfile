FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
ENV VITE_API_URL=/api/v1
RUN npm run build

FROM nginx:1.27-alpine

RUN rm -f /etc/nginx/conf.d/default.conf

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf.template /etc/nginx/templates/default.conf.template

ENV PORT=80
ENV USUARIOS_URL=[https://usuarios-production-2a507198.up.railway.app](https://usuarios-production-2a507198.up.railway.app)
ENV TURNOS_URL=[https://turnos-production-d0bec532.up.railway.app](https://turnos-production-d0bec532.up.railway.app)
ENV NOTIFICACIONES_URL=[https://notificaciones-production-974bc001.up.railway.app](https://notificaciones-production-974bc001.up.railway.app)

EXPOSE 80
