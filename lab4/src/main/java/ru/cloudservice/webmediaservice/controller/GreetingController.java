package ru.cloudservice.webmediaservice.controller;

import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.GetMapping;
import ru.cloudservice.webmediaservice.GreetingResponse;

@RestController
public class GreetingController {

    @GetMapping("/greeting")
    public GreetingResponse greeting(){
        GreetingResponse greetingResponse = new GreetingResponse("Hello, Docker!");
        return greetingResponse;
    }
}

