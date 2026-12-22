package com.bookstore.dto.response;

public class MessageResponse {

    private String message;
    private String email;

    public MessageResponse(String message, String email) {
        this.message = message;
        this.email = email;
    }

    public String getMessage() {
        return message;
    }

    public String getEmail() {
        return email;
    }
}
