import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Alert } from './Alert';
import {
  ReviewItem,
  feedbackApi,
  formatReviewDateVi,
} from '../api/feedbackApi';
import { ApiErrorResponse } from '../api/axiosClient';

export const MyFeedbackList: React.FC = () => {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // UC-14.3: inline edit state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editRating, setEditRating] = useState(5);
  const [editContent, setEditContent] = useState('');
  const [saving, setSaving] = useState(false);

  const loadOwnReviews = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await feedbackApi.getOwnReviews();
      setReviews(list);
    } catch {
      setError('Không thể tải danh sách nhận xét của bạn.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOwnReviews();
  }, [loadOwnReviews]);

  const startEdit = (review: ReviewItem) => {
    setEditingId(review.reviewId);
    setEditRating(review.rating);
    setEditContent(review.content);
    setError('');
    setNotice('');
  };

  const handleSaveEdit = async (e: React.FormEvent, reviewId: number) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!editContent.trim()) {
      setError('Nội dung đánh giá không được để trống.');
      return;
    }
    setSaving(true);
    try {
      const updated = await feedbackApi.updateOwnReview(reviewId, {
        rating: editRating,
        content: editContent.trim(),
      });
      setReviews((prev) => prev.map((r) => (r.reviewId === reviewId ? updated : r)));
      setEditingId(null);
      setNotice('Đã cập nhật nhận xét của bạn.');
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data) {
        const firstFieldErr = Object.values(err.response.data.errors ?? {})[0];
        setError(firstFieldErr || err.response.data.message || 'Không thể cập nhật nhận xét.');
      } else {
        setError('Không thể cập nhật nhận xét. Vui lòng thử lại.');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '20px 0', fontSize: '13px', color: 'var(--color-text-secondary)' }}>
        Đang tải danh sách nhận xét của bạn...
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {notice && <Alert type="success" message={notice} />}
      {error && <Alert type="error" message={error} />}

      {reviews.length === 0 ? (
        <div
          style={{
            padding: '28px 16px',
            textAlign: 'center',
            color: 'var(--color-text-secondary)',
            fontSize: '14px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <span>Bạn chưa gửi đánh giá nào.</span>
          <Link
            to="/products"
            style={{
              padding: '8px 16px',
              borderRadius: '6px',
              backgroundColor: 'var(--color-action-orange)',
              color: '#FFFFFF',
              textDecoration: 'none',
              fontFamily: 'var(--font-brand)',
              fontSize: '13px',
              fontWeight: 600,
            }}
          >
            Khám phá sản phẩm
          </Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {reviews.map((item) => {
            const isEditing = editingId === item.reviewId;
            const isHidden = item.status === 'HIDDEN';
            return (
              <article
                key={item.reviewId}
                style={{
                  border: '1px solid var(--color-border-subtle)',
                  borderRadius: '8px',
                  padding: '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  backgroundColor: '#FFFFFF',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    {item.productImageUrl && (
                      <img
                        src={item.productImageUrl}
                        alt={item.productName}
                        style={{
                          width: '48px',
                          height: '62px',
                          objectFit: 'contain',
                          borderRadius: '4px',
                          border: '1px solid var(--color-border-subtle)',
                          backgroundColor: '#FAFAFA',
                        }}
                      />
                    )}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <Link
                        to={`/products/${item.productId}`}
                        style={{
                          fontSize: '14px',
                          fontWeight: 700,
                          color: 'var(--color-brand-teal)',
                          textDecoration: 'none',
                        }}
                      >
                        {item.productName}
                      </Link>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ color: '#F59E0B', fontSize: '14px', letterSpacing: '1px' }}>
                          {'★'.repeat(item.rating)}
                          <span style={{ color: '#D1D5DB' }}>{'★'.repeat(5 - item.rating)}</span>
                        </span>
                        <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                          {formatReviewDateVi(item.createdAt)}
                        </span>
                        <span
                          style={{
                            padding: '2px 8px',
                            borderRadius: '999px',
                            fontSize: '11px',
                            fontWeight: 700,
                            backgroundColor: isHidden ? '#FEE2E2' : '#ECFDF5',
                            color: isHidden ? '#DC2626' : '#047857',
                          }}
                        >
                          {isHidden ? 'Đã bị ẩn' : 'Đang hiển thị'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {!isEditing && !isHidden && !item.reply && (
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      style={{
                        padding: '5px 12px',
                        borderRadius: '6px',
                        border: '1px solid var(--color-brand-teal)',
                        backgroundColor: '#FFFFFF',
                        color: 'var(--color-brand-teal)',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Chỉnh sửa
                    </button>
                  )}
                  {!isEditing && !isHidden && item.reply && (
                    <span
                      style={{
                        fontSize: '11px',
                        color: 'var(--color-text-muted)',
                        fontStyle: 'italic',
                      }}
                    >
                      Đã có phản hồi — không thể chỉnh sửa
                    </span>
                  )}
                </div>

                {isEditing ? (
                  <form
                    onSubmit={(e) => handleSaveEdit(e, item.reviewId)}
                    style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '4px' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 600 }}>Số sao:</span>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          aria-label={`${star} sao`}
                          onClick={() => setEditRating(star)}
                          style={{
                            border: 'none',
                            background: 'none',
                            padding: '0 2px',
                            fontSize: '22px',
                            lineHeight: 1,
                            color: star <= editRating ? '#F59E0B' : '#D1D5DB',
                            cursor: 'pointer',
                          }}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={3}
                      required
                      maxLength={2000}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      style={{
                        width: '100%',
                        boxSizing: 'border-box',
                        padding: '10px 12px',
                        borderRadius: '6px',
                        border: '1px solid var(--color-border-subtle)',
                        fontSize: '13px',
                        fontFamily: 'var(--font-body)',
                        resize: 'vertical',
                      }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => setEditingId(null)}
                        style={{
                          padding: '7px 14px',
                          borderRadius: '6px',
                          border: '1px solid var(--color-border-subtle)',
                          backgroundColor: '#FFFFFF',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        style={{
                          padding: '7px 16px',
                          borderRadius: '6px',
                          border: 'none',
                          backgroundColor: 'var(--color-action-orange)',
                          color: '#FFFFFF',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: saving ? 'not-allowed' : 'pointer',
                          opacity: saving ? 0.65 : 1,
                        }}
                      >
                        {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <p style={{ margin: 0, fontSize: '13px', lineHeight: '20px', color: 'var(--color-text-primary)', whiteSpace: 'pre-line' }}>
                      {item.content}
                    </p>
                    {item.reply && (
                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: '6px',
                          backgroundColor: '#F0FDF4',
                          borderLeft: '3px solid var(--color-brand-teal)',
                          fontSize: '12px',
                        }}
                      >
                        <div style={{ fontWeight: 700, color: 'var(--color-brand-teal)', marginBottom: '2px' }}>
                          Phản hồi từ BookStore · {formatReviewDateVi(item.reply.createdAt)}
                        </div>
                        <div style={{ color: 'var(--color-text-primary)', whiteSpace: 'pre-line' }}>
                          {item.reply.content}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
