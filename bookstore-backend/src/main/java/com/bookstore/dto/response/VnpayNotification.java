package com.bookstore.dto.response;

import com.fasterxml.jackson.annotation.JsonProperty;

public record VnpayNotification(@JsonProperty("RspCode") String code, @JsonProperty("Message") String message) {}
