import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import {
  CreateVoucherPayload,
  DiscountType,
  VoucherItem,
  VoucherStatus,
  formatDateTimeVi,
  formatDiscountLabel,
  formatVnd,
  voucherApi,
} from '../../api/voucherApi';
import { ApiErrorResponse } from '../../api/axiosClient';

const toDateTimeLocalValue = (date: Date): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const getDefaultForm = () => {
  const now = new Date();
  const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  return {
    code: '',
    name: '',
    discountType: 'FIXED_AMOUNT' as DiscountType,
    discountValue: '10000',
    minOrderValue: '50000',
    maxDiscount: '',
    usageLimit: '100',
    startsAt: toDateTimeLocalValue(now),
    endsAt: toDateTimeLocalValue(nextMonth),
    status: 'ACTIVE' as VoucherStatus,
  };
};

const fieldLabelStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
  fontSize: '12px',
  fontWeight: 600,
  color: 'var(--color-text-primary)',
  minWidth: 0,
};

const fieldInputStyle: React.CSSProperties = {
  width: '100%',
  minWidth: 0,
  boxSizing: 'border-box',
  height: '36px',
  padding: '0 10px',
  borderRadius: '6px',
  border: '1px solid var(--color-border-subtle)',
  fontSize: '13px',
  backgroundColor: '#FFFFFF',
};

export const AdminVoucherPage: React.FC = () => {
  const [vouchers, setVouchers] = useState<VoucherItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [keyword, setKeyword] = useState<string>('');
  const [togglingId, setTogglingId] = useState<number | null>(null);

  // UC-29.2: Detail modal
  const [detailVoucher, setDetailVoucher] = useState<VoucherItem | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // UC-29.3: Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(getDefaultForm);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // UC-29.4: Delete confirm modal
  const [deleteTarget, setDeleteTarget] = useState<VoucherItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadVouchers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await voucherApi.getAdminVouchers({
        status: statusFilter || undefined,
        keyword: keyword.trim() || undefined,
      });
      setVouchers(data);
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data?.message) {
        setError(err.response.data.message);
      } else {
        setError('Không thể tải danh sách mã giảm giá.');
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, keyword]);

  useEffect(() => {
    loadVouchers();
  }, [loadVouchers]);

  const handleToggleStatus = async (voucher: VoucherItem) => {
    if (togglingId === voucher.voucherId) return;
    const nextStatus: VoucherStatus = voucher.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setTogglingId(voucher.voucherId);
    setError('');
    setNotice('');
    try {
      const updated = await voucherApi.updateVoucherStatus(voucher.voucherId, nextStatus);
      setNotice(
        `Đã chuyển mã ${updated.code} sang trạng thái ${
          updated.status === 'ACTIVE' ? 'Hoạt động' : 'Tạm ngưng'
        }.`
      );
      if (detailVoucher?.voucherId === updated.voucherId) {
        setDetailVoucher(updated);
      }
      await loadVouchers();
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data?.message) {
        setError(err.response.data.message);
      } else {
        setError('Không thể cập nhật trạng thái mã giảm giá.');
      }
    } finally {
      setTogglingId(null);
    }
  };

  const handleViewDetail = async (voucherId: number) => {
    setDetailLoading(true);
    setError('');
    try {
      const detail = await voucherApi.getAdminVoucherDetail(voucherId);
      setDetailVoucher(detail);
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data?.message) {
        setError(err.response.data.message);
      } else {
        setError('Không thể tải chi tiết mã giảm giá.');
      }
    } finally {
      setDetailLoading(false);
    }
  };

  const handleOpenCreate = () => {
    setForm(getDefaultForm());
    setFormError('');
    setCreateOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const discountValue = Number(form.discountValue);
    const minOrderValue = Number(form.minOrderValue);
    const maxDiscount =
      form.discountType === 'PERCENTAGE' && form.maxDiscount.trim() !== ''
        ? Number(form.maxDiscount)
        : null;
    const usageLimit = Number(form.usageLimit);

    if (!form.code.trim() || !form.name.trim()) {
      setFormError('Vui lòng nhập mã và tên voucher.');
      return;
    }
    if (Number.isNaN(discountValue) || discountValue <= 0) {
      setFormError('Giá trị giảm phải lớn hơn 0.');
      return;
    }
    if (form.discountType === 'PERCENTAGE' && discountValue > 100) {
      setFormError('Phần trăm giảm giá không được vượt quá 100%.');
      return;
    }
    if (Number.isNaN(minOrderValue) || minOrderValue < 0) {
      setFormError('Đơn tối thiểu không hợp lệ.');
      return;
    }
    if (Number.isNaN(usageLimit) || usageLimit < 1) {
      setFormError('Giới hạn lượt dùng phải lớn hơn hoặc bằng 1.');
      return;
    }
    if (!form.startsAt || !form.endsAt || new Date(form.endsAt) <= new Date(form.startsAt)) {
      setFormError('Thời gian kết thúc phải sau thời gian bắt đầu.');
      return;
    }

    const payload: CreateVoucherPayload = {
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      discountType: form.discountType,
      discountValue,
      minOrderValue,
      maxDiscount,
      usageLimit,
      startsAt: form.startsAt.length === 16 ? `${form.startsAt}:00` : form.startsAt,
      endsAt: form.endsAt.length === 16 ? `${form.endsAt}:00` : form.endsAt,
      status: form.status,
    };

    setSubmitting(true);
    try {
      await voucherApi.createVoucher(payload);
      setCreateOpen(false);
      setNotice(`Đã tạo mã giảm giá ${payload.code} thành công.`);
      await loadVouchers();
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data) {
        const fieldErrs = err.response.data.errors;
        const firstFieldErr = fieldErrs ? Object.values(fieldErrs)[0] : '';
        setFormError(firstFieldErr || err.response.data.message || 'Không thể tạo voucher.');
      } else {
        setFormError('Không thể tạo voucher. Vui lòng thử lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await voucherApi.deleteVoucher(deleteTarget.voucherId);
      setNotice(`Đã xóa mã giảm giá ${deleteTarget.code}.`);
      setDeleteTarget(null);
      if (detailVoucher?.voucherId === deleteTarget.voucherId) {
        setDetailVoucher(null);
      }
      await loadVouchers();
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data?.message) {
        setError(err.response.data.message);
      } else {
        setError('Không thể xóa voucher.');
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AdminLayout title="Quản lý mã giảm giá">
      {notice && <Alert type="success" message={notice} />}
      {error && <Alert type="error" message={error} />}

      {/* Toolbar: Search, Status Filter, Create (UC-29.1 & UC-29.3) */}
      <section
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '8px',
          border: '1px solid #E5E7EB',
          padding: '16px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: 1 }}>
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm theo mã hoặc tên voucher..."
            style={{
              minWidth: '240px',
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
            <option value="ACTIVE">Đang hoạt động (ACTIVE)</option>
            <option value="INACTIVE">Tạm ngưng (INACTIVE)</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          style={{
            padding: '9px 16px',
            borderRadius: '6px',
            border: 'none',
            backgroundColor: 'var(--color-action-orange)',
            color: '#FFFFFF',
            fontFamily: 'var(--font-brand)',
            fontSize: '13px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          + Tạo mã giảm giá
        </button>
      </section>

      {/* Voucher Table (UC-29.1, UC-29.2, UC-29.4 + Toggle Status) */}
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
            Đang tải danh sách mã giảm giá...
          </div>
        ) : vouchers.length === 0 ? (
          <div style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: '14px' }}>
            Chưa có mã giảm giá nào phù hợp.
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ backgroundColor: '#F9FAFB', borderBottom: '1px solid #E5E7EB', textAlign: 'left' }}>
                <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Mã</th>
                <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Tên chương trình</th>
                <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Mức giảm</th>
                <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Đơn tối thiểu</th>
                <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Lượt dùng</th>
                <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Hiệu lực</th>
                <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Trạng thái</th>
                <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600, textAlign: 'right' }}>
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody>
              {vouchers.map((v) => {
                const isActive = v.status === 'ACTIVE';
                const isToggling = togglingId === v.voucherId;
                return (
                  <tr key={v.voucherId} style={{ borderBottom: '1px solid #F3F4F6' }}>
                    <td style={{ padding: '12px 16px', fontWeight: 700, color: 'var(--color-brand-teal)' }}>
                      {v.code}
                    </td>
                    <td style={{ padding: '12px 16px', color: 'var(--color-text-primary)', maxWidth: '240px' }}>
                      {v.name}
                    </td>
                    <td style={{ padding: '12px 16px', color: 'var(--color-action-orange)', fontWeight: 600 }}>
                      {formatDiscountLabel(v)}
                    </td>
                    <td style={{ padding: '12px 16px', color: 'var(--color-text-primary)' }}>
                      {formatVnd(v.minOrderValue)}
                    </td>
                    <td style={{ padding: '12px 16px', color: 'var(--color-text-primary)' }}>
                      {v.usageLimit}
                    </td>
                    <td style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontSize: '12px' }}>
                      <div>{formatDateTimeVi(v.startsAt)}</div>
                      <div>→ {formatDateTimeVi(v.endsAt)}</div>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <button
                        type="button"
                        disabled={isToggling}
                        onClick={() => handleToggleStatus(v)}
                        title={isActive ? 'Bấm để chuyển sang Tạm ngưng (INACTIVE)' : 'Bấm để kích hoạt lại (ACTIVE)'}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '4px 10px',
                          borderRadius: '999px',
                          border: isActive ? '1px solid #A7F3D0' : '1px solid #D1D5DB',
                          fontSize: '11px',
                          fontWeight: 700,
                          backgroundColor: isActive ? '#ECFDF5' : '#F3F4F6',
                          color: isActive ? '#047857' : '#4B5563',
                          cursor: isToggling ? 'wait' : 'pointer',
                          opacity: isToggling ? 0.65 : 1,
                        }}
                      >
                        <span
                          style={{
                            width: '7px',
                            height: '7px',
                            borderRadius: '50%',
                            backgroundColor: isActive ? '#10B981' : '#9CA3AF',
                          }}
                        />
                        {isToggling ? 'Đang đổi...' : isActive ? 'Hoạt động' : 'Tạm ngưng'}
                      </button>
                    </td>
                    <td style={{ padding: '12px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        disabled={detailLoading}
                        onClick={() => handleViewDetail(v.voucherId)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '5px',
                          border: '1px solid var(--color-border-subtle)',
                          backgroundColor: '#FFFFFF',
                          color: 'var(--color-brand-teal)',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          marginRight: '8px',
                        }}
                      >
                        Chi tiết
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(v)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '5px',
                          border: '1px solid #FECACA',
                          backgroundColor: '#FEF2F2',
                          color: '#DC2626',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Xóa
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {/* UC-29.2: Detail Modal */}
      {detailVoucher && (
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
              maxWidth: '500px',
              backgroundColor: '#FFFFFF',
              borderRadius: '10px',
              padding: '20px 22px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '17px', color: 'var(--color-brand-teal)' }}>
                Chi tiết mã giảm giá: {detailVoucher.code}
              </h2>
              <button
                type="button"
                onClick={() => setDetailVoucher(null)}
                style={{ border: 'none', background: 'none', fontSize: '20px', cursor: 'pointer', color: '#6B7280' }}
              >
                ×
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr', gap: '8px 12px', fontSize: '13px' }}>
              <span style={{ color: 'var(--color-text-secondary)' }}>Tên chương trình:</span>
              <strong>{detailVoucher.name}</strong>
              <span style={{ color: 'var(--color-text-secondary)' }}>Loại giảm:</span>
              <span>{detailVoucher.discountType === 'PERCENTAGE' ? 'Phần trăm (%)' : 'Số tiền cố định (₫)'}</span>
              <span style={{ color: 'var(--color-text-secondary)' }}>Mức giảm:</span>
              <strong style={{ color: 'var(--color-action-orange)' }}>{formatDiscountLabel(detailVoucher)}</strong>
              <span style={{ color: 'var(--color-text-secondary)' }}>Đơn tối thiểu:</span>
              <span>{formatVnd(detailVoucher.minOrderValue)}</span>
              <span style={{ color: 'var(--color-text-secondary)' }}>Giới hạn lượt dùng:</span>
              <span>{detailVoucher.usageLimit} lượt</span>
              <span style={{ color: 'var(--color-text-secondary)' }}>Bắt đầu:</span>
              <span>{formatDateTimeVi(detailVoucher.startsAt)}</span>
              <span style={{ color: 'var(--color-text-secondary)' }}>Kết thúc:</span>
              <span>{formatDateTimeVi(detailVoucher.endsAt)}</span>
              <span style={{ color: 'var(--color-text-secondary)' }}>Trạng thái:</span>
              <span>
                {detailVoucher.status === 'ACTIVE' ? 'Hoạt động (ACTIVE)' : 'Tạm ngưng (INACTIVE)'}
              </span>
              <span style={{ color: 'var(--color-text-secondary)' }}>Quản trị viên quản lý:</span>
              <span>{detailVoucher.createdByEmail || `#${detailVoucher.createdByAdminId}`}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
              <button
                type="button"
                onClick={() => setDetailVoucher(null)}
                style={{
                  padding: '8px 16px',
                  borderRadius: '6px',
                  border: '1px solid var(--color-border-subtle)',
                  backgroundColor: '#FFFFFF',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UC-29.3: Compact Create Modal (no horizontal/vertical scrollbars) */}
      {createOpen && (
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
            onSubmit={handleCreateSubmit}
            style={{
              width: '100%',
              maxWidth: '520px',
              boxSizing: 'border-box',
              backgroundColor: '#FFFFFF',
              borderRadius: '10px',
              padding: '20px 22px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '16px', color: 'var(--color-brand-teal)' }}>
                Tạo mã giảm giá mới
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                style={{ border: 'none', background: 'none', fontSize: '20px', lineHeight: 1, cursor: 'pointer', color: '#6B7280' }}
              >
                ×
              </button>
            </div>

            {formError && <Alert type="error" message={formError} />}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <label style={fieldLabelStyle}>
                <span>Mã voucher *</span>
                <input
                  type="text"
                  required
                  placeholder="VD: SALE20K"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  style={fieldInputStyle}
                />
              </label>

              <label style={fieldLabelStyle}>
                <span>Trạng thái</span>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as VoucherStatus })}
                  style={fieldInputStyle}
                >
                  <option value="ACTIVE">Hoạt động (ACTIVE)</option>
                  <option value="INACTIVE">Tạm ngưng (INACTIVE)</option>
                </select>
              </label>
            </div>

            <label style={fieldLabelStyle}>
              <span>Tên chương trình *</span>
              <input
                type="text"
                required
                placeholder="VD: Giảm 20.000₫ cho đơn từ 120.000₫"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                style={fieldInputStyle}
              />
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <label style={fieldLabelStyle}>
                <span>Loại giảm giá *</span>
                <select
                  value={form.discountType}
                  onChange={(e) => setForm({ ...form, discountType: e.target.value as DiscountType })}
                  style={fieldInputStyle}
                >
                  <option value="FIXED_AMOUNT">Số tiền cố định (₫)</option>
                  <option value="PERCENTAGE">Phần trăm (%)</option>
                </select>
              </label>

              <label style={fieldLabelStyle}>
                <span>{form.discountType === 'PERCENTAGE' ? 'Phần trăm giảm (%) *' : 'Số tiền giảm (₫) *'}</span>
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  value={form.discountValue}
                  onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                  style={fieldInputStyle}
                />
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <label style={fieldLabelStyle}>
                <span>Đơn tối thiểu (₫) *</span>
                <input
                  type="number"
                  required
                  min="0"
                  step="1000"
                  value={form.minOrderValue}
                  onChange={(e) => setForm({ ...form, minOrderValue: e.target.value })}
                  style={fieldInputStyle}
                />
              </label>

              <label style={fieldLabelStyle}>
                <span>Giới hạn lượt *</span>
                <input
                  type="number"
                  required
                  min="1"
                  value={form.usageLimit}
                  onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
                  style={fieldInputStyle}
                />
              </label>
            </div>

            {form.discountType === 'PERCENTAGE' && (
              <label style={fieldLabelStyle}>
                <span>Giảm tối đa (₫)</span>
                <input
                  type="number"
                  min="1000"
                  step="1000"
                  placeholder="Không bắt buộc (VD: 30000)"
                  value={form.maxDiscount}
                  onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })}
                  style={fieldInputStyle}
                />
              </label>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <label style={fieldLabelStyle}>
                <span>Bắt đầu *</span>
                <input
                  type="datetime-local"
                  required
                  value={form.startsAt}
                  onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
                  style={fieldInputStyle}
                />
              </label>

              <label style={fieldLabelStyle}>
                <span>Kết thúc *</span>
                <input
                  type="datetime-local"
                  required
                  value={form.endsAt}
                  onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
                  style={fieldInputStyle}
                />
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                style={{
                  padding: '8px 16px',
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
                disabled={submitting}
                style={{
                  padding: '8px 18px',
                  borderRadius: '6px',
                  border: 'none',
                  backgroundColor: 'var(--color-action-orange)',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: submitting ? 'not-allowed' : 'pointer',
                  opacity: submitting ? 0.65 : 1,
                }}
              >
                {submitting ? 'Đang lưu...' : 'Tạo voucher'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* UC-29.4: Delete Confirm Modal */}
      {deleteTarget && (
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
              maxWidth: '420px',
              backgroundColor: '#FFFFFF',
              borderRadius: '10px',
              padding: '22px 24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '16px', color: '#DC2626' }}>Xác nhận xóa mã giảm giá</h2>
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--color-text-secondary)', lineHeight: '20px' }}>
              Bạn có chắc chắn muốn xóa mã <strong style={{ color: 'var(--color-text-primary)' }}>{deleteTarget.code}</strong>?
              Mã sẽ ngừng hiệu lực và không hiển thị nữa.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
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
                disabled={deleting}
                onClick={handleConfirmDelete}
                style={{
                  padding: '8px 16px',
                  borderRadius: '6px',
                  border: 'none',
                  backgroundColor: '#DC2626',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: deleting ? 'not-allowed' : 'pointer',
                  opacity: deleting ? 0.65 : 1,
                }}
              >
                {deleting ? 'Đang xóa...' : 'Xác nhận xóa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
