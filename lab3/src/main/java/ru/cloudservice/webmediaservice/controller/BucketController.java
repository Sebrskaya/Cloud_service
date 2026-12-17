
package ru.cloudservice.webmediaservice.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import software.amazon.awssdk.services.s3.model.CreateBucketRequest;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import software.amazon.awssdk.services.s3.model.DeleteBucketRequest;

import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.Bucket;

import java.util.List;

@RestController
@RequestMapping("/api/buckets")
public class BucketController {

    private final S3Client s3;

    public BucketController(S3Client s3) {
        this.s3 = s3;
    }

    @GetMapping
    public List<String> listBuckets() {
        return s3.listBuckets() //Отправляет HTTPS-запрос к S3
                .buckets() //Получает список бакетов из ответа
                .stream()        // Начинаем обработку элементов
                .map(Bucket::name)//	Извлекает названия бакетов
                .toList();//	Собирает названия в Java-список
    }

    public record CreateBucketBody(String name) {}

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public void createBucket(@RequestBody CreateBucketBody body) {
        s3.createBucket(
                CreateBucketRequest.builder()//	Формирует запрос S3
                        .bucket(body.name())//	Получает имя нового бакета и записывает
                        .build()
        );// 	Отправляет запрос на создание бакета в VK Cloud
    }

    @DeleteMapping("/{name}")
    @ResponseStatus(HttpStatus.NO_CONTENT)//	Возвращает HTTP 204 после успешного удаления
    public void deleteBucket(@PathVariable String name) {
        s3.deleteBucket(
                DeleteBucketRequest.builder()//Формирует запрос удаления S3
                        .bucket(name)
                        .build()
        );	//Отправляет подписанный HTTPS DELETE-запрос в VK Cloud
    }

}
