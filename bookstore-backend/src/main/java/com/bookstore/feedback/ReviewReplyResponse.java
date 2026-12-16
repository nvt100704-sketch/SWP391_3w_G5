package com.bookstore.feedback;

import java.time.LocalDateTime;

public record ReviewReplyResponse(
        Long replyId,
        Long repliedByStaffId,
        String repliedByEmail,
        String content,
        LocalDateTime createdAt
) {
}
