# Собираю фронтенд
FROM node:24-alpine AS build
WORKDIR /app
RUN npm install --global pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Ставлю зависимости из lock-файла
RUN pnpm install --frozen-lockfile
COPY . .
# Проверяю и собираю приложение
RUN pnpm test && pnpm build

# Nginx отдаёт готовый сайт
FROM nginx:1.28-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
