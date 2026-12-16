import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import {
  ReviewItem,
  feedbackApi,
  formatReviewDateVi,
} from '../../api/feedbackApi';
import { ApiErrorResponse } from '../../api/axiosClient';

export const AdminReviewPage: React.FC = () => {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // UC-24.1 filters
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [ratingFilter, setRatingFilter] = useState('');

  // UC-24.2 hide/unhide state
  const [hideTarget, setHideTarget] = useState<ReviewItem | null>(null);
  const [moderatingId, setModeratingId] = useState<number | null>(null);

  // UC-24.3 reply modal state
  const [replyTarget, setReplyTarget] = useState<ReviewItem | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [replyError, setReplyError] = useState('');
  const [replying, setReplying] = useState(false);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await feedbackApi.getAdminReviews({
        status: statusFilter || undefined,
        rating: ratingFilter ? Number(ratingFilter) : undefined,
        keyword: keyword.trim() || undefined,
      });
      setReviews(data);
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data?.message) {
        setError(err.response.data.message);
      } else {
        setError('Không thể tải danh sách đánh giá.');
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, ratingFilter, keyword]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  const handleConfirmHide = async () => {
    if (!hideTarget) return;
    setModeratingId(hideTarget.reviewId);
    setError('');
    setNotice('');
    try {
      await feedbackApi.hideReview(hideTarget.reviewId);
      setNotice(`Đã ẩn đánh giá #${hideTarget.reviewId} của ${hideTarget.customerName}.`);
      setHideTarget(null);
      await loadReviews();
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data?.message) {
        setError(err.response.data.message);
      } else {
        setError('Không thể ẩn đánh giá.');
      }
    } finally {
      setModeratingId(null);
    }
  };

  const handleUnhide = async (review: ReviewItem) => {
    setModeratingId(review.reviewId);
    setError('');
    setNotice('');
    try {
      await feedbackApi.unhideReview(review.reviewId);
      setNotice(`Đã hiển thị lại đánh giá #${review.reviewId}.`);
      await loadReviews();
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data?.message) {
        setError(err.response.data.message);
      } else {
        setError('Không thể hiển thị lại đánh giá.');
      }
    } finally {
      setModeratingId(null);
    }
  };

  const handleOpenReply = (review: ReviewItem) => {
    setReplyTarget(review);
    setReplyContent('');
    setReplyError('');
  };

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTarget) return;
    setReplyError('');
    if (!replyContent.trim()) {
      setReplyError('Vui lòng nhập nội dung phản hồi.');
      return;
    }

    setReplying(true);
    try {
      await feedbackApi.replyToReview(replyTarget.reviewId, replyContent.trim());
      setNotice(`Đã gửi phản hồi cho đánh giá #${replyTarget.reviewId}.`);
      setReplyTarget(null);
      setReplyContent('');
      await loadReviews();
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data) {
        const firstFieldErr = Object.values(err.response.data.errors ?? {})[0];
        setReplyError(firstFieldErr || err.response.data.message || 'Không thể gửi phản hồi.');
      } else {
        setReplyError('Không thể gửi phản hồi. Vui lòng thử lại.');
      }
    } finally {
      setReplying(false);
    }
  };

  return (
    <AdminLayout title="Quản lý đánh giá">
      {notice && <Alert type="success" message={notice} />}
      {error && <Alert type="error" message={error} />}

      {/* Toolbar: Search, Status, Rating (UC-24.1) */}
      <section
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '8px',
          border: '1px solid #E5E7EB',
          padding: '16px 20px',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          flexWrap: 'wrap',
        }}
      >
        <input
          type="text"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Tìm theo sản phẩm, khách hàng hoặc nội dung..."
          style={{
            minWidth: '260px',
            flex: 1,
            maxWidth: '380px',
            padding: '8px 12px',
            borderRadius: '6px',
            border: '1px solid var(--color-border-subtle)',
            fontSize: '13px',
          }}
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{
            padding: '8px 12px',
            borderRadius: '6px',
            border: '1px solid var(--color-border-subtle)',
            fontSize: '13px',
            backgroundColor: '#FFFFFF',
          }}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="VISIBLE">Đang hiển thị (VISIBLE)</option>
          <option value="HIDDEN">Đã ẩn (HIDDEN)</option>
        </select>
        <select
          value={ratingFilter}
          onChange={(e) => setRatingFilter(e.target.value)}
          style={{
            padding: '8px 12px',
            borderRadius: '6px',
            border: '1px solid var(--color-border-subtle)',
            fontSize: '13px',
            backgroundColor: '#FFFFFF',
          }}
        >
          <option value="">Tất cả số sao</option>
          <option value="5">5 sao</option>
          <option value="4">4 sao</option>
          <option value="3">3 sao</option>
          <option value="2">2 sao</option>
          <option value="1">1 sao</option>
        </select>
      </section>

      {/* Reviews Table (UC-24.1, UC-24.2, UC-24.3) */}
      <section
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '8px',
          border: '1px solid #E5E7EB',
          overflowX: 'auto',
        }}
      >
        {loading ? (
          <div style={{ padding: '32px', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: '13px' }}>
            Đang tải danh sách đánh giá...
          </div>
        ) : reviews.length === 0 ? (
          <div style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: '14px' }}>
            Chưa có đánh giá nào phù hợp.
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ backgroundColor: '#F9FAFB', borderBottom: '1px solid #E5E7EB', textAlign: 'left' }}>
                <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Sản phẩm</th>
                <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Khách hàng</th>
                <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Đánh giá</th>
                <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Nội dung &amp; Phản hồi</th>
                <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Trạng thái</th>
                <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600, textAlign: 'right' }}>
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody>
              {reviews.map((r) => {
                const isVisible = r.status === 'VISIBLE';
                const isModerating = moderatingId === r.reviewId;
                return (
                  <tr key={r.reviewId} style={{ borderBottom: '1px solid #F3F4F6', verticalAlign: 'top' }}>
                    <td style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--color-brand-teal)', maxWidth: '180px' }}>
                      {r.productName}
                    </td>
                    <td style={{ padding: '12px 16px', minWidth: '150px' }}>
                      <div style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{r.customerName}</div>
                      {r.customerEmail && (
                        <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>{r.customerEmail}</div>
                      )}
                      <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                        {formatReviewDateVi(r.createdAt)}
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px', whiteSpace: 'nowrap' }}>
                      <span style={{ color: '#F59E0B', fontSize: '14px' }}>
                        {'★'.repeat(r.rating)}
                        <span style={{ color: '#D1D5DB' }}>{'★'.repeat(5 - r.rating)}</span>
                      </span>
                      <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>{r.rating}/5</div>
                    </td>
                    <td style={{ padding: '12px 16px', maxWidth: '340px' }}>
                      <div style={{ color: 'var(--color-text-primary)', lineHeight: '19px', whiteSpace: 'pre-line' }}>
                        {r.content}
                      </div>
                      {r.reply && (
                        <div
                          style={{
                            marginTop: '8px',
                            padding: '8px 10px',
                            borderRadius: '6px',
                            backgroundColor: '#F0FDF4',
                            borderLeft: '3px solid var(--color-brand-teal)',
                            fontSize: '12px',
                          }}
                        >
                          <div style={{ fontWeight: 700, color: 'var(--color-brand-teal)', marginBottom: '2px' }}>
                            Phản hồi ({r.reply.repliedByEmail || 'Nhân viên'}) · {formatReviewDateVi(r.reply.createdAt)}
                          </div>
                          <div style={{ color: 'var(--color-text-primary)', whiteSpace: 'pre-line' }}>
                            {r.reply.content}
                          </div>
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '12px 16px', whiteSpace: 'nowrap' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '3px 9px',
                          borderRadius: '999px',
                          fontSize: '11px',
                          fontWeight: 700,
                          backgroundColor: isVisible ? '#ECFDF5' : '#FEE2E2',
                          color: isVisible ? '#047857' : '#DC2626',
                        }}
                      >
                        {isVisible ? 'Hiển thị' : 'Đã ẩn'}
                      </span>
                      {r.moderatedByEmail && r.moderatedAt && (
                        <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                          {r.moderatedByEmail}
                          <br />
                          {formatReviewDateVi(r.moderatedAt)}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '12px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {!r.reply ? (
                          <button
                            type="button"
                            onClick={() => handleOpenReply(r)}
                            style={{
                              padding: '5px 10px',
                              borderRadius: '5px',
                              border: '1px solid var(--color-brand-teal)',
                              backgroundColor: '#FFFFFF',
                              color: 'var(--color-brand-teal)',
                              fontSize: '12px',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            Phản hồi
                          </button>
                        ) : (
                          <span
                            style={{
                              padding: '5px 8px',
                              borderRadius: '5px',
                              backgroundColor: '#ECFDF5',
                              color: '#047857',
                              fontSize: '11px',
                              fontWeight: 600,
                            }}
                          >
                            ✓ Đã phản hồi
                          </span>
                        )}

                        {isVisible ? (
                          <button
                            type="button"
                            disabled={isModerating}
                            onClick={() => setHideTarget(r)}
                            style={{
                              padding: '5px 10px',
                              borderRadius: '5px',
                              border: '1px solid #FECACA',
                              backgroundColor: '#FEF2F2',
                              color: '#DC2626',
                              fontSize: '12px',
                              fontWeight: 600,
                              cursor: isModerating ? 'wait' : 'pointer',
                            }}
                          >
                            Ẩn
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isModerating}
                            onClick={() => void handleUnhide(r)}
                            style={{
                              padding: '5px 10px',
                              borderRadius: '5px',
                              border: '1px solid var(--color-border-subtle)',
                              backgroundColor: '#FFFFFF',
                              color: 'var(--color-text-primary)',
                              fontSize: '12px',
                              fontWeight: 600,
                              cursor: isModerating ? 'wait' : 'pointer',
                            }}
                          >
                            Hiện lại
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {/* UC-24.2: Hide Confirmation Modal */}
      {hideTarget && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 50,
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '430px',
              backgroundColor: '#FFFFFF',
              borderRadius: '10px',
              padding: '20px 22px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '16px', color: '#DC2626' }}>Xác nhận ẩn đánh giá</h2>
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--color-text-secondary)', lineHeight: '20px' }}>
              Bạn có chắc chắn muốn ẩn đánh giá của{' '}
              <strong style={{ color: 'var(--color-text-primary)' }}>{hideTarget.customerName}</strong> cho sản phẩm{' '}
              <strong style={{ color: 'var(--color-text-primary)' }}>{hideTarget.productName}</strong>? Đánh giá sẽ không còn hiển thị công khai trên trang sản phẩm.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                disabled={moderatingId !== null}
                onClick={() => setHideTarget(null)}
                style={{
                  padding: '8px 14px',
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
                type="button"
                disabled={moderatingId !== null}
                onClick={() => void handleConfirmHide()}
                style={{
                  padding: '8px 16px',
                  borderRadius: '6px',
                  border: 'none',
                  backgroundColor: '#DC2626',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: moderatingId !== null ? 'not-allowed' : 'pointer',
                  opacity: moderatingId !== null ? 0.65 : 1,
                }}
              >
                {moderatingId !== null ? 'Đang xử lý...' : 'Xác nhận ẩn'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UC-24.3: Reply Modal */}
      {replyTarget && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 50,
          }}
        >
          <form
            onSubmit={handleReplySubmit}
            style={{
              width: '100%',
              maxWidth: '520px',
              boxSizing: 'border-box',
              backgroundColor: '#FFFFFF',
              borderRadius: '10px',
              padding: '20px 22px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '16px', color: 'var(--color-brand-teal)' }}>
                Phản hồi đánh giá khách hàng
              </h2>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                style={{ border: 'none', background: 'none', fontSize: '20px', lineHeight: 1, cursor: 'pointer', color: '#6B7280' }}
              >
                ×
              </button>
            </div>

            <div
              style={{
                padding: '10px 12px',
                borderRadius: '6px',
                backgroundColor: '#F9FAFB',
                border: '1px solid #E5E7EB',
                fontSize: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <div>
                <strong>{replyTarget.customerName}</strong> — <span style={{ color: 'var(--color-brand-teal)' }}>{replyTarget.productName}</span>
              </div>
              <div style={{ color: '#F59E0B' }}>{'★'.repeat(replyTarget.rating)}</div>
              <div style={{ color: 'var(--color-text-primary)', whiteSpace: 'pre-line' }}>{replyTarget.content}</div>
            </div>

            {replyError && <Alert type="error" message={replyError} />}

            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
              <span>Nội dung phản hồi *</span>
              <textarea
                rows={4}
                required
                maxLength={2000}
                value={replyContent}
                onChange={(e) => setReplyContent(e.target.value)}
                placeholder="Nhập lời cảm ơn hoặc giải đáp từ BookStore..."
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
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                disabled={replying}
                onClick={() => setReplyTarget(null)}
                style={{
                  padding: '8px 14px',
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
                disabled={replying}
                style={{
                  padding: '8px 16px',
                  borderRadius: '6px',
                  border: 'none',
                  backgroundColor: 'var(--color-action-orange)',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: replying ? 'not-allowed' : 'pointer',
                  opacity: replying ? 0.65 : 1,
                }}
              >
                {replying ? 'Đang gửi...' : 'Gửi phản hồi'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminLayout>
  );
};
