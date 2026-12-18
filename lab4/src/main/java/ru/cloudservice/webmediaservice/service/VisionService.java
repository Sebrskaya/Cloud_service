package ru.cloudservice.webmediaservice.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;

import software.amazon.awssdk.services.s3.S3Client;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Map;


@Service
public class VisionService {

    private final RestClient client = RestClient.create();	//Отправляет HTTP-запросы
    private final S3Client s3;//позволяет получить фотографию непосредственно из облачного хранилища.

    @Value("${VISION_CLIENT_ID}")//Получает настройки из переменных окружения
    private String clientId;

    @Value("${VISION_CLIENT_SECRET}")//Получает настройки из переменных окружения
    private String clientSecret;

    @Value("${VISION_OAUTH_URL}")//Получает настройки из переменных окружения
    private String oauthUrl;

    public VisionService(S3Client s3) {
        this.s3 = s3;
    }

    public String getAccessToken() {//	Возвращает токен для обращения к Vision

        Map<?, ?> response = client.post()
                .uri(oauthUrl)
                .contentType(MediaType.APPLICATION_JSON)//	Указывает формат JSON
                .body(Map.of(//	Передаёт Client ID и Client Secret
                        "grant_type", "client_credentials",
                        "client_id", clientId,
                        "client_secret", clientSecret
                ))
                .retrieve()//	Получает ответ сервера
                .body(Map.class);

        if (response == null ||
                !(response.get("access_token") instanceof String token)) {
            throw new IllegalStateException("Не удалось получить OAuth-токен");
        }

        return token;
    }
    // Распознаём объекты на фотографии из S3
    public String recognize(String bucket, String key) {//передаёт из S3 фото и отправляет в vision с помощью OAuth

        // Получаем изображение из S3
        var image = s3.getObjectAsBytes(request -> request
                .bucket(bucket)
                .key(key));

        String contentType = image.response().contentType();

        if (contentType == null || !contentType.startsWith("image/")) {
            throw new IllegalArgumentException("Object is not an image");
        }

        // Подготавливаем файл для Vision
        ByteArrayResource file = new ByteArrayResource(image.asByteArray()) {//представляет байты фотографии как файл для HTTP-запроса.
            @Override
            public String getFilename() {
                return "file_0.jpg";
            }
        };

        // Настройки распознавания
        String meta = """
                {
                  "mode": ["multiobject"],
                  "images": [{"name": "file_0"}]
                }
                """;

        HttpHeaders metaHeaders = new HttpHeaders();
        metaHeaders.setContentType(MediaType.APPLICATION_JSON);

        HttpHeaders fileHeaders = new HttpHeaders();
        fileHeaders.setContentType(MediaType.parseMediaType(contentType));

        var parts = new LinkedMultiValueMap<String, Object>();//объединяет JSON-метаданные и фотографию

        parts.add("meta", new HttpEntity<>(meta, metaHeaders));
        parts.add("file_0", new HttpEntity<>(file, fileHeaders));

        // Получаем OAuth-токен
        String token = getAccessToken();

        String url = "https://smarty.mail.ru/api/v1/objects/detect"
                + "?oauth_provider=mcs&oauth_token="
                + URLEncoder.encode(token, StandardCharsets.UTF_8);

        // Отправляем изображение на распознавание
        String result = client.post()
                .uri(URI.create(url))
                .contentType(MediaType.MULTIPART_FORM_DATA)
                .body(parts)
                .retrieve()
                .body(String.class);

        if (result == null) {
            throw new IllegalStateException("Empty Vision response");
        }

        return result;
    }
}