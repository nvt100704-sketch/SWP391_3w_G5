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

const toDateTimeLocalFromIso = (iso: string): string => {
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(iso)) {
    return iso.slice(0, 16);
  }
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : toDateTimeLocalValue(date);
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
    usageLimitPerCustomer: '1',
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

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingVoucher, setEditingVoucher] = useState<VoucherItem | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [form, setForm] = useState(getDefaultForm);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // UC-28.4: Delete confirm modal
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

  const handleOpenCreate = () => {
    setEditingVoucher(null);
    setForm(getDefaultForm());
    setFormError('');
    setModalOpen(true);
  };

  const handleOpenEdit = async (voucherId: number) => {
    setEditLoading(true);
    setError('');
    setFormError('');
    try {
      const detail = await voucherApi.getAdminVoucherDetail(voucherId);
      setEditingVoucher(detail);
      setForm({
        code: detail.code,
        name: detail.name,
        discountType: detail.discountType,
        discountValue: String(detail.discountValue),
        minOrderValue: String(detail.minOrderValue),
        maxDiscount: detail.maxDiscount !== null ? String(detail.maxDiscount) : '',
        usageLimit: String(detail.usageLimit),
        usageLimitPerCustomer: String(detail.usageLimitPerCustomer),
        startsAt: toDateTimeLocalFromIso(detail.startsAt),
        endsAt: toDateTimeLocalFromIso(detail.endsAt),
        status: detail.status,
      });
      setModalOpen(true);
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data?.message) {
        setError(err.response.data.message);
      } else {
        setError('Không thể tải thông tin mã giảm giá để chỉnh sửa.');
      }
    } finally {
      setEditLoading(false);
    }
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setEditingVoucher(null);
    setFormError('');
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const discountValue = Number(form.discountValue);
    const minOrderValue = Number(form.minOrderValue);
    const maxDiscount =
      form.discountType === 'PERCENTAGE' && form.maxDiscount.trim() !== ''
        ? Number(form.maxDiscount)
        : null;
    const usageLimit = Number(form.usageLimit);
    const usageLimitPerCustomer = Number(form.usageLimitPerCustomer);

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
      setFormError('Giới hạn tổng lượt dùng phải lớn hơn hoặc bằng 1.');
      return;
    }
    if (Number.isNaN(usageLimitPerCustomer) || usageLimitPerCustomer < 1) {
      setFormError('Lượt dùng mỗi khách hàng phải lớn hơn hoặc bằng 1.');
      return;
    }
    if (usageLimitPerCustomer > usageLimit) {
      setFormError('Lượt dùng mỗi khách không được vượt quá tổng lượt dùng.');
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
      usageLimitPerCustomer,
      startsAt: form.startsAt.length === 16 ? `${form.startsAt}:00` : form.startsAt,
      endsAt: form.endsAt.length === 16 ? `${form.endsAt}:00` : form.endsAt,
      status: form.status,
    };

    setSubmitting(true);
    try {
      if (editingVoucher) {
        await voucherApi.updateVoucher(editingVoucher.voucherId, payload);
        setNotice(`Đã cập nhật mã giảm giá ${payload.code} thành công.`);
      } else {
        await voucherApi.createVoucher(payload);
        setNotice(`Đã tạo mã giảm giá ${payload.code} thành công.`);
      }
      handleCloseModal();
      await loadVouchers();
    } catch (err) {
      const fallbackMsg = editingVoucher ? 'Không thể cập nhật voucher.' : 'Không thể tạo voucher.';
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data) {
        const fieldErrs = err.response.data.errors;
        const firstFieldErr = fieldErrs ? Object.values(fieldErrs)[0] : '';
        setFormError(firstFieldErr || err.response.data.message || fallbackMsg);
      } else {
        setFormError(`${fallbackMsg} Vui lòng thử lại.`);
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
      if (editingVoucher?.voucherId === deleteTarget.voucherId) {
        handleCloseModal();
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

      <div className="bs-management">
        <section className="bs-management-card">
          <div className="bs-management-toolbar-row">
            <div className="bs-management-toolbar">
              <label className="bs-management-field">
                Tìm mã giảm giá
                <input
                  type="text"
                  className="bs-input"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Tìm theo mã hoặc tên voucher..."
                />
              </label>
              <label className="bs-management-field">
                Trạng thái
                <select
                  className="bs-input"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="ACTIVE">Đang hoạt động (ACTIVE)</option>
                  <option value="INACTIVE">Tạm ngưng (INACTIVE)</option>
                </select>
              </label>
            </div>

            <div className="bs-management-toolbar-action">
              <button
                type="button"
                onClick={handleOpenCreate}
                className="btn btn-md btn-primary"
              >
                + Tạo mã giảm giá
              </button>
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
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
                      <div style={{ fontWeight: 600 }}>{v.usageLimit} tổng</div>
                      <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                        {v.usageLimitPerCustomer} / khách
                      </div>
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
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        <button
                          type="button"
                          disabled={editLoading}
                          onClick={() => handleOpenEdit(v.voucherId)}
                          className="btn btn-sm btn-outline-brand"
                        >
                          Chỉnh sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(v)}
                          className="btn btn-sm btn-outline-danger"
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
          </div>
        </section>
      </div>

      {/* Create / Edit Voucher Modal */}
      {modalOpen && (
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
            onSubmit={handleFormSubmit}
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '16px', color: 'var(--color-brand-teal)' }}>
                  {editingVoucher ? `Chỉnh sửa mã giảm giá: ${editingVoucher.code}` : 'Tạo mã giảm giá mới'}
                </h2>
                {editingVoucher && (
                  <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                    Quản trị viên tạo: {editingVoucher.createdByEmail || `#${editingVoucher.createdByAdminId}`}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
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

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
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
                <span>Tổng lượt *</span>
                <input
                  type="number"
                  required
                  min="1"
                  value={form.usageLimit}
                  onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
                  style={fieldInputStyle}
                />
              </label>

              <label style={fieldLabelStyle}>
                <span>Lượt / khách *</span>
                <input
                  type="number"
                  required
                  min="1"
                  value={form.usageLimitPerCustomer}
                  onChange={(e) => setForm({ ...form, usageLimitPerCustomer: e.target.value })}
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
                onClick={handleCloseModal}
                className="btn btn-md btn-outline-neutral"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="btn btn-md btn-primary"
              >
                {submitting ? 'Đang lưu...' : editingVoucher ? 'Lưu thay đổi' : 'Tạo voucher'}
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
                className="btn btn-md btn-outline-neutral"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="btn btn-md btn-danger"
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
