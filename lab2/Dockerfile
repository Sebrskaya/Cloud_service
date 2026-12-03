# Этап 1: сборка приложения. Образ содержит Maven 3.9 и JDK 21.
# Имя build позволяет позже скопировать результат из этого этапа.
FROM maven:3.9-eclipse-temurin-21 AS build
# Рабочая папка внутри образа: здесь выполняются следующие команды.
WORKDIR /workspace
# Копируем описание проекта и зависимостей из lab2 в рабочую папку.
COPY pom.xml .
# Копируем исходный код и ресурсы приложения.
COPY src ./src
# Собираем JAR в target: --batch-mode отключает интерактивный режим,
# --no-transfer-progress убирает индикаторы скачивания зависимостей,
# -DskipTests пропускает выполнение тестов (но не их компиляцию).
RUN mvn --batch-mode --no-transfer-progress package -DskipTests

# Этап 2: образ для запуска. В нём только Java 21 JRE на базе Alpine,
# без Maven и JDK из этапа сборки.
FROM eclipse-temurin:21-jre-alpine
# Папка, в которой будет находиться готовое приложение.
WORKDIR /app
# Создаём системную группу и пользователя app для запуска без прав root.
RUN addgroup -S app && adduser -S app -G app
# Забираем собранный JAR из этапа build и называем его app.jar.
COPY --from=build /workspace/target/*.jar app.jar
# Следующие команды и само приложение выполняются от пользователя app.
USER app
# Документируем порт приложения внутри контейнера.
# EXPOSE не открывает порт на компьютере — это делает ports в Compose.
EXPOSE 8080
# Команда запуска контейнера: Java выполняет наш JAR.
ENTRYPOINT ["java", "-jar", "app.jar"]

