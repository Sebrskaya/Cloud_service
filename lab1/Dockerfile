#берём готовый образ jre 21 версии. jre, потому что мы уже собрали проект
FROM eclipse-temurin:21-jre

# рабочая папка в образе
WORKDIR /app

# Копируем jar в образ
COPY target/*.jar app.jar

# Запуск app внутри контейнера
ENTRYPOINT ["java","-jar","app.jar"]

