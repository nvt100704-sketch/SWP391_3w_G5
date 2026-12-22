package com.bookstore.repository;
import com.bookstore.entity.ReviewReply;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ReviewReplyRepository extends JpaRepository<ReviewReply, Long> {

    boolean existsByReviewReviewId(Long reviewId);

    @Query("""
            SELECT rr FROM ReviewReply rr
            JOIN FETCH rr.repliedBy
            WHERE rr.review.reviewId = :reviewId
            """)
    Optional<ReviewReply> findByReviewIdWithStaff(@Param("reviewId") Long reviewId);

    @Query("""
            SELECT rr FROM ReviewReply rr
            JOIN FETCH rr.repliedBy
            WHERE rr.review.reviewId IN :reviewIds
            """)
    List<ReviewReply> findByReviewIdsWithStaff(@Param("reviewIds") Collection<Long> reviewIds);
}
