package ru.cloudservice.webmediaservice;

import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.GetMapping;

@RestController
public class GreetingController {

    @GetMapping("/greeting")
    public GreetingResponse greeting(){
        GreetingResponse greetingResponse = new GreetingResponse("Hello, Docker!");
        return greetingResponse;
    }
}

