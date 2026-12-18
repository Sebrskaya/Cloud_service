
package ru.cloudservice.webmediaservice.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

import java.util.List;
import software.amazon.awssdk.services.s3.model.S3Object;

import java.io.IOException;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;

import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;

@RestController
@RequestMapping("/api/buckets/{bucket}/objects")
public class ObjectController {

    private final S3Client s3;

    public ObjectController(S3Client s3) {
        this.s3 = s3;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, String> upload(
            @PathVariable String bucket,
            @RequestParam("file") MultipartFile file //	Получает файл из HTTP-запроса
    ) throws IOException {

        if (file.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Empty file"
            );
        }

        String filename = file.getOriginalFilename();
        String key = UUID.randomUUID() + "-" +//Создаёт уникальную часть имени, чтобы файлы не перезаписывали друг друга
                (filename == null ? "upload" :
                        filename.replaceAll("[^a-zA-Z0-9._-]", "_"));

        s3.putObject(
                PutObjectRequest.builder()//Указывает бакет, ключ объекта и тип содержимого
                        .bucket(bucket)
                        .key(key)
                        .contentType(file.getContentType())
                        .build(),
                RequestBody.fromBytes(file.getBytes())//Передаёт байты фотографии SDK
        );//Загружает объект в VK Cloud

        return Map.of("bucket", bucket, "key", key);//	Возвращает данные о загруженном объекте в JSON
    }

    @GetMapping
    public List<String> listObjects(@PathVariable String bucket) {
        return s3.listObjectsV2(request -> request.bucket(bucket))// Отправляет запрос списка объектов в VK Cloud
                .contents()//	Получает объекты из ответа S3
                .stream()
                .map(S3Object::key)//	Извлекает ключ каждого объекта и выводит их
                .toList();//	Формирует список, который Spring вернёт в JSON
    }

    @GetMapping("/{key}")
    public ResponseEntity<byte[]> download(
            @PathVariable String bucket,
            @PathVariable String key) {

        var result = s3.getObjectAsBytes(
                GetObjectRequest.builder()
                        .bucket(bucket)
                        .key(key)
                        .build()
        );

        String type = result.response().contentType();

        return ResponseEntity.ok()
                .contentType(type == null
                        ? MediaType.APPLICATION_OCTET_STREAM
                        : MediaType.parseMediaType(type))
                .body(result.asByteArray());
    }


    @DeleteMapping("/{key}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @PathVariable String bucket,
            @PathVariable String key) {

        s3.deleteObject(
                DeleteObjectRequest.builder()
                        .bucket(bucket)
                        .key(key)
                        .build()
        );
    }


}
