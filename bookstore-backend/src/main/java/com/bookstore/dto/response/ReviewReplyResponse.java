package com.bookstore.dto.response;

import java.time.LocalDateTime;

public record ReviewReplyResponse(
        Long replyId,
        Long repliedByStaffId,
        String repliedByEmail,
        String content,
        LocalDateTime createdAt
) {
}
