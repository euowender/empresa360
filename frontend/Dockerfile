# Empresa360 — Frontend (React + Vite)
# Estágio 1: build
FROM node:24-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# URL da API em produção (ex.: https://api.empresa360.exemplo/api).
# Vazio = mesma origem, caminho /api (o nginx abaixo faz o proxy).
ARG VITE_API_URL=
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# Estágio 2: nginx servindo o build estático
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
