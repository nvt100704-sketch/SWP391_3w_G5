import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { OrderLine } from '../api/orderApi';
import { ApiErrorResponse } from '../api/axiosClient';
import { ReviewItem, feedbackApi, formatReviewDateVi } from '../api/feedbackApi';
import { Alert } from './Alert';

interface OrderFeedbackBoxProps {
  items: OrderLine[];
}

const StarPicker: React.FC<{
  value: number;
  onChange?: (rating: number) => void;
  size?: number;
}> = ({ value, onChange, size = 20 }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
    {[1, 2, 3, 4, 5].map((star) => {
      const filled = star <= value;
      return (
        <button
          key={star}
          type="button"
          disabled={!onChange}
          onClick={() => onChange?.(star)}
          aria-label={`${star} sao`}
          style={{
            border: 'none',
            background: 'none',
            padding: 0,
            lineHeight: 1,
            fontSize: `${size}px`,
            color: filled ? '#F59E0B' : '#D1D5DB',
            cursor: onChange ? 'pointer' : 'default',
          }}
        >
          ★
        </button>
      );
    })}
  </span>
);

export const OrderFeedbackBox: React.FC<OrderFeedbackBoxProps> = ({ items }) => {
  const [reviewsByProduct, setReviewsByProduct] = useState<Record<number, ReviewItem>>({});
  const [selectedProductId, setSelectedProductId] = useState<number>(items[0]?.productId ?? 0);
  const [loading, setLoading] = useState(true);

  const [rating, setRating] = useState(5);
  const [content, setContent] = useState('');
  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (items.length > 0 && !items.some((i) => i.productId === selectedProductId)) {
      setSelectedProductId(items[0].productId);
    }
  }, [items, selectedProductId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    feedbackApi
      .getOwnReviews()
      .then((list) => {
        if (!active) return;
        const map: Record<number, ReviewItem> = {};
        for (const review of list) {
          map[review.productId] = review;
        }
        setReviewsByProduct(map);
      })
      .catch(() => {
        if (active) setReviewsByProduct({});
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeItem = items.find((i) => i.productId === selectedProductId) ?? items[0];
  if (!activeItem) return null;

  const existingReview = reviewsByProduct[activeItem.productId] ?? null;

  const handleSelectProduct = (productId: number) => {
    setSelectedProductId(productId);
    setEditing(false);
    setError('');
    setNotice('');
    setRating(5);
    setContent('');
  };

  const handleStartEdit = () => {
    if (!existingReview) return;
    setRating(existingReview.rating);
    setContent(existingReview.content);
    setEditing(true);
    setError('');
    setNotice('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const trimmed = content.trim();
    if (!trimmed) {
      setError('Vui lòng nhập nội dung đánh giá.');
      return;
    }

    setSubmitting(true);
    try {
      const saved = existingReview
        ? await feedbackApi.updateOwnReview(existingReview.reviewId, { rating, content: trimmed })
        : await feedbackApi.createReview({ productId: activeItem.productId, rating, content: trimmed });

      setReviewsByProduct((prev) => ({ ...prev, [activeItem.productId]: saved }));
      setEditing(false);
      setContent('');
      setRating(5);
      setNotice(existingReview ? 'Đã cập nhật đánh giá của bạn.' : 'Cảm ơn bạn đã gửi đánh giá sản phẩm!');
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

  return (
    <div
      style={{
        border: '1px solid var(--color-border-subtle)',
        borderRadius: '8px',
        padding: '14px 16px',
        backgroundColor: '#FAFAFA',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
        <strong style={{ fontSize: '14px', color: 'var(--color-brand-teal)', fontFamily: 'var(--font-brand)' }}>
          Đánh giá sản phẩm
        </strong>
        <Link
          to={`/products/${activeItem.productId}`}
          style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-action-orange)', textDecoration: 'none' }}
        >
          Xem sản phẩm ›
        </Link>
      </div>

      {items.length > 1 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {items.map((item) => {
            const isSelected = item.productId === activeItem.productId;
            const reviewed = Boolean(reviewsByProduct[item.productId]);
            return (
              <button
                key={item.productId}
                type="button"
                onClick={() => handleSelectProduct(item.productId)}
                style={{
                  padding: '4px 10px',
                  borderRadius: '999px',
                  border: isSelected ? '1px solid var(--color-brand-teal)' : '1px solid var(--color-border-subtle)',
                  backgroundColor: isSelected ? '#ECFDF5' : '#FFFFFF',
                  color: isSelected ? 'var(--color-brand-teal)' : 'var(--color-text-secondary)',
                  fontSize: '12px',
                  fontWeight: isSelected ? 700 : 500,
                  cursor: 'pointer',
                  maxWidth: '220px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
                title={item.name}
              >
                {reviewed ? '✓ ' : ''}{item.name}
              </button>
            );
          })}
        </div>
      )}

      {notice && <Alert type="success" message={notice} />}
      {error && <Alert type="error" message={error} />}

      {loading ? (
        <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>Đang tải trạng thái đánh giá...</div>
      ) : existingReview && !editing ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  padding: '2px 8px',
                  borderRadius: '999px',
                  backgroundColor: '#ECFDF5',
                  color: '#047857',
                  fontSize: '11px',
                  fontWeight: 700,
                }}
              >
                Đã đánh giá
              </span>
              <StarPicker value={existingReview.rating} size={16} />
            </div>
            {existingReview.status !== 'HIDDEN' && !existingReview.reply && (
              <button
                type="button"
                onClick={handleStartEdit}
                className="btn btn-sm btn-outline-brand"
              >
                Chỉnh sửa
              </button>
            )}
            {existingReview.status !== 'HIDDEN' && existingReview.reply && (
              <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', fontStyle: 'italic' }}>
                Đã có phản hồi — không thể chỉnh sửa
              </span>
            )}
          </div>
          <p style={{ margin: 0, fontSize: '13px', lineHeight: '19px', color: 'var(--color-text-primary)', whiteSpace: 'pre-line' }}>
            {existingReview.content}
          </p>
          <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
            Gửi lúc {formatReviewDateVi(existingReview.createdAt)}
          </span>
          {existingReview.reply && (
            <div
              style={{
                marginTop: '4px',
                padding: '8px 10px',
                borderRadius: '6px',
                backgroundColor: '#FFFFFF',
                borderLeft: '3px solid var(--color-brand-teal)',
                fontSize: '12px',
              }}
            >
              <div style={{ fontWeight: 700, color: 'var(--color-brand-teal)', marginBottom: '2px' }}>
                Phản hồi từ BookStore · {formatReviewDateVi(existingReview.reply.createdAt)}
              </div>
              <div style={{ color: 'var(--color-text-primary)', whiteSpace: 'pre-line' }}>
                {existingReview.reply.content}
              </div>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>Chọn số sao:</span>
            <StarPicker value={rating} onChange={setRating} size={22} />
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#D97706' }}>{rating} / 5 sao</span>
          </div>
          <textarea
            rows={2}
            required
            maxLength={2000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={`Chia sẻ cảm nhận về "${activeItem.name}"...`}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: '8px 10px',
              borderRadius: '6px',
              border: '1px solid var(--color-border-subtle)',
              fontSize: '13px',
              fontFamily: 'var(--font-body)',
              backgroundColor: '#FFFFFF',
              resize: 'vertical',
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            {editing && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setEditing(false);
                  setError('');
                }}
                className="btn btn-sm btn-outline-neutral"
              >
                Hủy
              </button>
            )}
            <button type="submit" disabled={submitting} className="btn btn-sm btn-primary">
              {submitting ? 'Đang gửi...' : editing ? 'Lưu chỉnh sửa' : 'Gửi đánh giá'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
