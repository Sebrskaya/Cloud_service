package ru.cloudservice.webmediaservice.controller;

import org.springframework.web.bind.annotation.*;
import ru.cloudservice.webmediaservice.service.VisionService;

import org.springframework.http.MediaType;

import java.util.Map;

@RestController
@RequestMapping("/api/vision")
public class VisionController {

    private final VisionService visionService;

    public VisionController(VisionService visionService) {
        this.visionService = visionService;
    }

    @GetMapping("/check")
    public Map<String, String> check() {
        String token = visionService.getAccessToken();//получаем токен из visionService

        return Map.of(//результат проверки
                "oauth", token.isBlank() ? "error" : "ok"
        );
    }

    @PostMapping(
            value = "/{bucket}/{key}/recognize",//принимает название бакета и ключ фотографии.
            produces = MediaType.APPLICATION_JSON_VALUE
    )
    public String recognize(
            @PathVariable String bucket,
            @PathVariable String key) {

        return visionService.recognize(bucket, key);//распознаёт объекты
    }
}