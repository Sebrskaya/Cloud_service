# Лабораторная №2 — Cloud Media

## Запуск всего приложения в Docker

Нужен Docker Desktop с запущенным Linux engine и Docker Compose. Java, Maven, Node.js и pnpm на компьютере для этого способа не нужны: сборка происходит внутри образов.

В папке lab2 должен находиться ваш существующий локальный .env:

```dotenv
AWS_ACCESS_KEY_ID=ваш_ключ
AWS_SECRET_ACCESS_KEY=ваш_секретный_ключ
```

Файл не нужно копировать во frontend. Compose передаёт переменные только контейнеру backend. .env исключён из Git и контекстов сборки; содержимое не включается в Docker-образы.

Из корня репозитория:

```powershell
cd lab2
docker compose up --build -d
```

- Приложение: http://localhost:5173
- Spring Boot: http://localhost:8080
- Проверка запуска Java: http://localhost:8080/greeting

Перед запуском остановите локальные Spring Boot и Vite, если они уже занимают порты 8080 и 5173. Порты контейнеров опубликованы только на 127.0.0.1.

Если нужно сохранить работающий локальный Java-процесс, в PowerShell можно выбрать другой внешний порт бэкенда:

```powershell
$env:BACKEND_PORT = "18080"
docker compose up --build -d
```

Фронтенд всё равно доступен на localhost:5173 и обращается к backend:8080 внутри Docker. Для возврата к внешнему порту 8080 освободите его, выполните `Remove-Item Env:BACKEND_PORT` и повторите `docker compose up -d`.

Фронтенд запускается после успешной проверки /greeting бэкенда. Эта проверка подтверждает запуск приложения, но не доступ к VK Cloud: доступ проверяется при работе с бакетами.

## Команды

```powershell
docker compose ps
docker compose logs -f
docker compose down
```

После изменений исходников повторите `docker compose up --build -d`. После изменения ключей: `docker compose up -d --force-recreate backend`. Остановка контейнеров не удаляет объекты в VK Cloud.

## Устройство

- Dockerfile бэкенда собирает существующий Maven-проект и запускает JAR на Java 21 от непривилегированного пользователя. Java-код и pom.xml не изменены. При сборке образа тесты бэкенда пропускаются.
- frontend/Dockerfile устанавливает зависимости по lockfile, запускает тесты фронтенда, TypeScript-проверку и сборку Vite.
- Готовые файлы React отдаёт Nginx. Он проксирует /api/ к backend:8080 внутри Compose-сети. Браузер обращается к localhost:5173; CORS-настройки Spring Boot не нужны.
- В контейнере используется собранный frontend без hot reload. Локальный режим Vite сохранён.
- Хранилище остаётся в VK Cloud: для S3-операций нужны интернет и действующие ключи.

Сведения об API, ограничениях и локальной разработке — в [frontend/README.md](frontend/README.md).

## Проверено

- Оба образа успешно собраны из исходников; внутри сборки frontend прошли 7 тестов, TypeScript и Vite build.
- Оба контейнера запущены со статусом healthy на портах 8080 и 5173.
- Проверка nginx -t успешна.
- Главная страница, /greeting бэкенда и /api/buckets через Nginx ответили HTTP 200.
- В ходе этой проверки файлы и бакеты в VK Cloud не создавались и не удалялись.

Настройки основаны на документации [Compose env_file](https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/) и [Nginx proxy_pass](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass).
