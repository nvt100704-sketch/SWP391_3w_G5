package com.bookstore.dto.request;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.util.Set;

public record MarkNotificationsReadRequest(
        @NotEmpty
        @Size(max = 1000)
        Set<@NotNull @Positive Long> notificationIds
) {}
