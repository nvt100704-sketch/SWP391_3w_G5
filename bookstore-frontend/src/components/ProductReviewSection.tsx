import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Alert } from './Alert';
import {
  ProductReviewsData,
  feedbackApi,
  formatReviewDateVi,
} from '../api/feedbackApi';
import { ApiErrorResponse } from '../api/axiosClient';
import { authStorage } from '../utils/authStorage';

interface ProductReviewSectionProps {
  productId: number;
}

const StarPicker: React.FC<{
  value: number;
  onChange?: (rating: number) => void;
  size?: number;
}> = ({ value, onChange, size = 22 }) => (
  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
    {[1, 2, 3, 4, 5].map((star) => {
      const filled = star <= value;
      if (!onChange) {
        return (
          <span
            key={star}
            style={{
              fontSize: `${size}px`,
              lineHeight: 1,
              color: filled ? '#F59E0B' : '#D1D5DB',
            }}
          >
            ★
          </span>
        );
      }
      return (
        <button
          key={star}
          type="button"
          aria-label={`${star} sao`}
          onClick={() => onChange(star)}
          style={{
            border: 'none',
            background: 'none',
            padding: '0 2px',
            fontSize: `${size}px`,
            lineHeight: 1,
            color: filled ? '#F59E0B' : '#D1D5DB',
            cursor: 'pointer',
          }}
        >
          ★
        </button>
      );
    })}
  </div>
);

export const ProductReviewSection: React.FC<ProductReviewSectionProps> = ({ productId }) => {
  const user = authStorage.getUser();
  const isCustomer = user?.role === 'CUSTOMER';

  const [data, setData] = useState<ProductReviewsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // UC-14.2: Create form state
  const [rating, setRating] = useState(5);
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // UC-14.3: Edit form state
  const [editing, setEditing] = useState(false);
  const [editRating, setEditRating] = useState(5);
  const [editContent, setEditContent] = useState('');
  const [updating, setUpdating] = useState(false);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await feedbackApi.getProductReviews(productId);
      setData(res);
    } catch {
      setError('Không thể tải đánh giá sản phẩm.');
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    setEditing(false);
    setNotice('');
    setRating(5);
    setContent('');
    void loadReviews();
  }, [loadReviews]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!content.trim()) {
      setError('Vui lòng nhập nội dung đánh giá.');
      return;
    }

    setSubmitting(true);
    try {
      await feedbackApi.createReview({
        productId,
        rating,
        content: content.trim(),
      });
      setContent('');
      setRating(5);
      setNotice('Cảm ơn bạn! Đánh giá của bạn đã được gửi thành công.');
      await loadReviews();
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data) {
        const firstFieldErr = Object.values(err.response.data.errors ?? {})[0];
        setError(firstFieldErr || err.response.data.message || 'Không thể gửi đánh giá.');
      } else {
        setError('Không thể gửi đánh giá. Vui lòng thử lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEdit = () => {
    if (!data?.myReview) return;
    setEditRating(data.myReview.rating);
    setEditContent(data.myReview.content);
    setError('');
    setNotice('');
    setEditing(true);
  };

  const handleUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.myReview) return;
    setError('');
    setNotice('');

    if (!editContent.trim()) {
      setError('Nội dung đánh giá không được để trống.');
      return;
    }

    setUpdating(true);
    try {
      await feedbackApi.updateOwnReview(data.myReview.reviewId, {
        rating: editRating,
        content: editContent.trim(),
      });
      setEditing(false);
      setNotice('Đã cập nhật đánh giá của bạn.');
      await loadReviews();
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data) {
        const firstFieldErr = Object.values(err.response.data.errors ?? {})[0];
        setError(firstFieldErr || err.response.data.message || 'Không thể cập nhật đánh giá.');
      } else {
        setError('Không thể cập nhật đánh giá. Vui lòng thử lại.');
      }
    } finally {
      setUpdating(false);
    }
  };

  return (
    <section
      style={{
        backgroundColor: 'var(--color-card-bg)',
        borderRadius: '8px',
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
      }}
    >
      {/* Header + Average Rating */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          paddingBottom: '12px',
          borderBottom: '1px solid var(--color-border-subtle)',
        }}
      >
        <h2
          style={{
            margin: 0,
            fontFamily: 'var(--font-brand)',
            fontSize: '16px',
            fontWeight: 700,
            color: 'var(--color-brand-teal)',
          }}
        >
          Đánh giá sản phẩm
        </h2>

        {data && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
            <StarPicker value={Math.round(data.averageRating)} size={18} />
            <strong style={{ color: 'var(--color-action-orange)', fontSize: '15px' }}>
              {data.totalReviews > 0 ? `${data.averageRating.toFixed(1)} / 5` : 'Chưa có đánh giá'}
            </strong>
            {data.totalReviews > 0 && (
              <span style={{ color: 'var(--color-text-secondary)' }}>({data.totalReviews} nhận xét)</span>
            )}
          </div>
        )}
      </div>

      {notice && <Alert type="success" message={notice} />}
      {error && <Alert type="error" message={error} />}

      {loading ? (
        <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>Đang tải đánh giá...</div>
      ) : (
        data && (
          <>
            {/* Customer Action Area (UC-14.2 Create / UC-14.3 Edit) */}
            {!user ? (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '8px',
                  backgroundColor: '#F9FAFB',
                  border: '1px solid var(--color-border-subtle)',
                  fontSize: '13px',
                  color: 'var(--color-text-secondary)',
                }}
              >
                Vui lòng{' '}
                <Link to="/login" style={{ color: 'var(--color-action-orange)', fontWeight: 600 }}>
                  đăng nhập
                </Link>{' '}
                và mua sản phẩm (đơn hàng đã giao thành công) để gửi đánh giá.
              </div>
            ) : !isCustomer ? null : data.myReview ? (
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: '8px',
                  backgroundColor: '#F0FDF4',
                  border: '1px solid #BBF7D0',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <strong style={{ fontSize: '13px', color: 'var(--color-brand-teal)' }}>
                      Đánh giá của bạn
                    </strong>
                    {data.myReview.status === 'HIDDEN' && (
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: '999px',
                          fontSize: '11px',
                          fontWeight: 600,
                          backgroundColor: '#FEE2E2',
                          color: '#DC2626',
                        }}
                      >
                        Đã bị ẩn
                      </span>
                    )}
                  </div>
                  {!editing && data.myReview.status === 'VISIBLE' && !data.myReview.reply && (
                    <button
                      type="button"
                      onClick={handleStartEdit}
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
                  {!editing && data.myReview.status === 'VISIBLE' && data.myReview.reply && (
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

                {editing ? (
                  <form onSubmit={handleUpdateSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 600 }}>Chọn số sao:</span>
                      <StarPicker value={editRating} onChange={setEditRating} size={24} />
                    </div>
                    <textarea
                      rows={3}
                      required
                      maxLength={2000}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      placeholder="Chia sẻ cảm nhận của bạn về sản phẩm..."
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
                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        disabled={updating}
                        onClick={() => setEditing(false)}
                        style={{
                          padding: '7px 14px',
                          borderRadius: '6px',
                          border: '1px solid var(--color-border-subtle)',
                          backgroundColor: '#FFFFFF',
                          fontSize: '13px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        disabled={updating}
                        style={{
                          padding: '7px 16px',
                          borderRadius: '6px',
                          border: 'none',
                          backgroundColor: 'var(--color-action-orange)',
                          color: '#FFFFFF',
                          fontSize: '13px',
                          fontWeight: 600,
                          cursor: updating ? 'not-allowed' : 'pointer',
                          opacity: updating ? 0.65 : 1,
                        }}
                      >
                        {updating ? 'Đang lưu...' : 'Lưu thay đổi'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <StarPicker value={data.myReview.rating} size={16} />
                      <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                        {formatReviewDateVi(data.myReview.createdAt)}
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: '13px', lineHeight: '20px', color: 'var(--color-text-primary)', whiteSpace: 'pre-line' }}>
                      {data.myReview.content}
                    </p>
                    {data.myReview.reply && (
                      <div
                        style={{
                          marginTop: '4px',
                          padding: '10px 12px',
                          borderRadius: '6px',
                          backgroundColor: '#FFFFFF',
                          borderLeft: '3px solid var(--color-brand-teal)',
                          fontSize: '12px',
                        }}
                      >
                        <div style={{ fontWeight: 700, color: 'var(--color-brand-teal)', marginBottom: '2px' }}>
                          Phản hồi từ BookStore · {formatReviewDateVi(data.myReview.reply.createdAt)}
                        </div>
                        <div style={{ color: 'var(--color-text-primary)', whiteSpace: 'pre-line' }}>
                          {data.myReview.reply.content}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : data.canReview ? (
              <form
                onSubmit={handleCreateSubmit}
                style={{
                  padding: '16px',
                  borderRadius: '8px',
                  backgroundColor: '#FAFAFA',
                  border: '1px solid var(--color-border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <strong style={{ fontSize: '14px', color: 'var(--color-brand-teal)' }}>
                  Viết đánh giá của bạn
                </strong>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>Đánh giá:</span>
                  <StarPicker value={rating} onChange={setRating} size={24} />
                  <span style={{ fontSize: '12px', fontWeight: 600, color: '#D97706' }}>{rating} / 5 sao</span>
                </div>
                <textarea
                  rows={3}
                  required
                  maxLength={2000}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Chia sẻ trải nghiệm của bạn về chất lượng sách, đóng gói, nội dung..."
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
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="submit"
                    disabled={submitting}
                    style={{
                      padding: '8px 18px',
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: 'var(--color-action-orange)',
                      color: '#FFFFFF',
                      fontFamily: 'var(--font-brand)',
                      fontSize: '13px',
                      fontWeight: 600,
                      cursor: submitting ? 'not-allowed' : 'pointer',
                      opacity: submitting ? 0.65 : 1,
                    }}
                  >
                    {submitting ? 'Đang gửi...' : 'Gửi đánh giá'}
                  </button>
                </div>
              </form>
            ) : (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '8px',
                  backgroundColor: '#F9FAFB',
                  border: '1px solid var(--color-border-subtle)',
                  fontSize: '13px',
                  color: 'var(--color-text-secondary)',
                }}
              >
                Bạn chỉ có thể gửi đánh giá sau khi đơn hàng chứa sản phẩm này đã được giao thành công.
              </div>
            )}

            {/* Public Reviews List */}
            {data.reviews.length === 0 ? (
              <div style={{ fontSize: '13px', color: 'var(--color-text-muted)', padding: '8px 0' }}>
                Chưa có nhận xét nào cho sản phẩm này.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {data.reviews.map((item) => (
                  <article
                    key={item.reviewId}
                    style={{
                      padding: '14px 0',
                      borderBottom: '1px solid #F3F4F6',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <strong style={{ fontSize: '13px', color: 'var(--color-text-primary)' }}>
                          {item.customerName}
                        </strong>
                        {item.ownReview && (
                          <span
                            style={{
                              padding: '2px 7px',
                              borderRadius: '999px',
                              backgroundColor: 'var(--color-accent-lime)',
                              color: 'var(--color-brand-teal)',
                              fontSize: '11px',
                              fontWeight: 700,
                            }}
                          >
                            Của bạn
                          </span>
                        )}
                      </div>
                      <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                        {formatReviewDateVi(item.createdAt)}
                      </span>
                    </div>
                    <StarPicker value={item.rating} size={15} />
                    <p style={{ margin: '2px 0 0', fontSize: '13px', lineHeight: '20px', color: 'var(--color-text-primary)', whiteSpace: 'pre-line' }}>
                      {item.content}
                    </p>
                    {item.reply && (
                      <div
                        style={{
                          marginTop: '6px',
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
                  </article>
                ))}
              </div>
            )}
          </>
        )
      )}
    </section>
  );
};
