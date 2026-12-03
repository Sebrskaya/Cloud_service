# Этап 1: собираем React-приложение с помощью Node.js 24 на базе Alpine.
# Название build используется для копирования результата в финальный образ.
FROM node:24-alpine AS build
# Рабочая папка для установки зависимостей и сборки.
WORKDIR /app
# Устанавливаем конкретную версию менеджера пакетов pnpm.
RUN npm install --global pnpm@11.25.0
# Сначала копируем только описание зависимостей, lockfile и настройки pnpm.
# Если они не изменились, Docker сможет переиспользовать слой установки.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Устанавливаем версии из lockfile, не обновляя его.
# При несовпадении lockfile и package.json сборка остановится с ошибкой.
RUN pnpm install --frozen-lockfile
# Копируем остальные файлы frontend, кроме исключённых в .dockerignore.
COPY . .
# Выполняем тесты; при успехе проверяем TypeScript и собираем Vite в dist.
RUN pnpm test && pnpm build

# Этап 2: Nginx отдаёт готовые файлы браузеру. Node.js здесь уже не нужен.
FROM nginx:1.28-alpine
# Заменяем стандартную конфигурацию: раздача React и прокси /api к backend.
COPY nginx.conf /etc/nginx/conf.d/default.conf
# Копируем только результат сборки из первого этапа в папку сайта Nginx.
COPY --from=build /app/dist /usr/share/nginx/html
# Внутренний HTTP-порт Nginx. Compose связывает его с localhost:5173.
EXPOSE 80
# Команда запуска Nginx уже задана в базовом образе, повторять её не нужно.
