import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { PagedStaffResponse, StaffDetail, StaffResponse, staffApi } from '../../api/staffApi';
import { ApiErrorResponse } from '../../api/axiosClient';

const PAGE_SIZE = 10;

const formatDateTimeVi = (value: string | null): string => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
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

export const AdminStaffPage: React.FC = () => {
  const [data, setData] = useState<PagedStaffResponse | null>(null);
  const [page, setPage] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [notice, setNotice] = useState<string>('');

  // UC-27.3: Search & Filter state
  const [keyword, setKeyword] = useState<string>('');
  const [debouncedKeyword, setDebouncedKeyword] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');

  // UC-27.5: Direct status toggle loading tracker
  const [togglingId, setTogglingId] = useState<number | null>(null);

  // UC-27.2: Detail modal
  const [detailStaff, setDetailStaff] = useState<StaffDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);

  // UC-27.4: Create modal
  const [createOpen, setCreateOpen] = useState<boolean>(false);
  const [createEmail, setCreateEmail] = useState<string>('');
  const [createPassword, setCreatePassword] = useState<string>('');
  const [createConfirmPassword, setCreateConfirmPassword] = useState<string>('');
  const [showCreatePassword, setShowCreatePassword] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedKeyword(keyword.trim());
      setPage(0);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [keyword]);

  const loadStaffAccounts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await staffApi.getStaffAccounts({
        keyword: debouncedKeyword,
        status: statusFilter,
        page,
        size: PAGE_SIZE,
      });
      setData(response);
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data?.message) {
        setError(err.response.data.message);
      } else {
        setError('Không thể tải danh sách tài khoản nhân viên.');
      }
    } finally {
      setLoading(false);
    }
  }, [debouncedKeyword, statusFilter, page]);

  useEffect(() => {
    loadStaffAccounts();
  }, [loadStaffAccounts]);

  const handleToggleStatus = async (staff: StaffResponse) => {
    if (togglingId === staff.staffId) return;
    const nextStatus = staff.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setTogglingId(staff.staffId);
    setError('');
    setNotice('');
    try {
      const updated = await staffApi.updateStaffStatus(staff.staffId, {
        status: nextStatus,
      });
      setNotice(
        `Đã chuyển tài khoản ${updated.email} (#${updated.staffId}) sang trạng thái ${
          updated.status === 'ACTIVE' ? 'Hoạt động' : 'Ngừng hoạt động'
        }.`
      );
      if (detailStaff?.staffId === updated.staffId) {
        const freshDetail = await staffApi.getStaffDetail(updated.staffId);
        setDetailStaff(freshDetail);
      }
      await loadStaffAccounts();
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data?.message) {
        setError(err.response.data.message);
      } else {
        setError('Không thể cập nhật trạng thái tài khoản nhân viên.');
      }
    } finally {
      setTogglingId(null);
    }
  };

  const handleViewDetail = async (staffId: number) => {
    setDetailLoading(true);
    setError('');
    try {
      const detail = await staffApi.getStaffDetail(staffId);
      setDetailStaff(detail);
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data?.message) {
        setError(err.response.data.message);
      } else {
        setError('Không thể tải chi tiết tài khoản nhân viên.');
      }
    } finally {
      setDetailLoading(false);
    }
  };

  const handleResetFilters = () => {
    setKeyword('');
    setDebouncedKeyword('');
    setStatusFilter('');
    setPage(0);
  };

  const handleOpenCreate = () => {
    setNotice('');
    setCreateEmail('');
    setCreatePassword('');
    setCreateConfirmPassword('');
    setShowCreatePassword(false);
    setFormError('');
    setCreateOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const trimmedEmail = createEmail.trim();
    if (!trimmedEmail) {
      setFormError('Vui lòng nhập email nhân viên.');
      return;
    }
    if (createPassword.length < 6) {
      setFormError('Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }
    if (createPassword !== createConfirmPassword) {
      setFormError('Mật khẩu xác nhận không khớp.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await staffApi.createStaff({
        email: trimmedEmail,
        password: createPassword,
      });
      setCreateOpen(false);
      setNotice(`Đã tạo tài khoản nhân viên ${created.email} (#${created.staffId}) thành công.`);
      if (page === 0) {
        await loadStaffAccounts();
      } else {
        setPage(0);
      }
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data) {
        const fieldErrs = err.response.data.errors;
        const firstFieldErr = fieldErrs ? Object.values(fieldErrs)[0] : '';
        setFormError(firstFieldErr || err.response.data.message || 'Không thể tạo tài khoản nhân viên.');
      } else {
        setFormError('Không thể tạo tài khoản nhân viên. Vui lòng thử lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const staffList = data?.items ?? [];
  const hasActiveFilters = Boolean(keyword.trim() || statusFilter);

  return (
    <AdminLayout title="Quản lý nhân viên">
      {notice && <Alert type="success" message={notice} />}
      {error && <Alert type="error" message={error} />}

      {/* Toolbar: Search, Status Filter (UC-27.3), Create (UC-27.4) */}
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
            placeholder="Tìm theo email hoặc ID nhân viên..."
            style={{
              minWidth: '240px',
              height: '40px',
              padding: '0 12px',
              borderRadius: '8px',
              border: '1px solid var(--color-border-subtle)',
              fontSize: '13px',
              boxSizing: 'border-box',
            }}
          />
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
            style={{
              height: '40px',
              padding: '0 12px',
              borderRadius: '8px',
              border: '1px solid var(--color-border-subtle)',
              fontSize: '13px',
              backgroundColor: '#FFFFFF',
              boxSizing: 'border-box',
            }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang hoạt động (ACTIVE)</option>
            <option value="INACTIVE">Ngừng hoạt động (INACTIVE)</option>
          </select>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="btn btn-sm btn-outline-neutral"
              style={{ height: '40px', padding: '0 14px' }}
            >
              Xóa bộ lọc
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="btn btn-md btn-primary"
        >
          + Tạo tài khoản nhân viên
        </button>
      </section>

      {/* Staff Table (UC-27.1, UC-27.2, UC-27.3, UC-27.5) */}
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
            Đang tải danh sách tài khoản nhân viên...
          </div>
        ) : staffList.length === 0 ? (
          <div style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: '14px' }}>
            Chưa có tài khoản nhân viên nào phù hợp.
          </div>
        ) : (
          <>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#F9FAFB', borderBottom: '1px solid #E5E7EB', textAlign: 'left' }}>
                  <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>ID</th>
                  <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Email nhân viên</th>
                  <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Xác thực email</th>
                  <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Ngày tạo</th>
                  <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Cập nhật</th>
                  <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Trạng thái</th>
                  <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600, textAlign: 'right' }}>
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody>
                {staffList.map((staff) => {
                  const isActive = staff.status === 'ACTIVE';
                  const isVerified = Boolean(staff.emailVerifiedAt);
                  const isToggling = togglingId === staff.staffId;
                  return (
                    <tr key={staff.staffId} style={{ borderBottom: '1px solid #F3F4F6' }}>
                      <td style={{ padding: '12px 16px', color: 'var(--color-text-primary)', whiteSpace: 'nowrap' }}>
                        #{staff.staffId}
                      </td>
                      <td style={{ padding: '12px 16px', color: 'var(--color-brand-teal)', fontWeight: 600 }}>
                        {staff.email}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '4px 10px',
                            borderRadius: '999px',
                            border: isVerified ? '1px solid #BFDBFE' : '1px solid #FDE68A',
                            fontSize: '11px',
                            fontWeight: 700,
                            backgroundColor: isVerified ? '#EFF6FF' : '#FFFBEB',
                            color: isVerified ? '#1D4ED8' : '#B45309',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {isVerified ? 'Đã xác thực' : 'Chưa xác thực'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontSize: '12px', whiteSpace: 'nowrap' }}>
                        {formatDateTimeVi(staff.createdAt)}
                      </td>
                      <td style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontSize: '12px', whiteSpace: 'nowrap' }}>
                        {formatDateTimeVi(staff.updatedAt)}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() => handleToggleStatus(staff)}
                          title={isActive ? 'Bấm để chuyển sang Ngừng hoạt động (INACTIVE)' : 'Bấm để kích hoạt lại (ACTIVE)'}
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
                            whiteSpace: 'nowrap',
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
                          {isToggling ? 'Đang đổi...' : isActive ? 'Hoạt động' : 'Ngừng hoạt động'}
                        </button>
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                          <button
                            type="button"
                            disabled={detailLoading}
                            onClick={() => handleViewDetail(staff.staffId)}
                            className="btn btn-sm btn-outline-brand"
                          >
                            Chi tiết
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {data && data.totalPages > 1 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 16px',
                  borderTop: '1px solid #E5E7EB',
                  fontSize: '13px',
                  color: 'var(--color-text-secondary)',
                }}
              >
                <span>
                  Trang <strong>{data.page + 1}</strong> / {data.totalPages} ({data.totalElements} nhân viên)
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    type="button"
                    disabled={data.page <= 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="btn btn-sm btn-outline-neutral"
                  >
                    Trước
                  </button>
                  <button
                    type="button"
                    disabled={data.page >= data.totalPages - 1}
                    onClick={() => setPage((p) => Math.min(data.totalPages - 1, p + 1))}
                    className="btn btn-sm btn-outline-neutral"
                  >
                    Sau
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* UC-27.2: Detail Modal */}
      {detailStaff && (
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
                Chi tiết tài khoản nhân viên: #{detailStaff.staffId}
              </h2>
              <button
                type="button"
                onClick={() => setDetailStaff(null)}
                style={{ border: 'none', background: 'none', fontSize: '20px', cursor: 'pointer', color: '#6B7280' }}
              >
                ×
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr', gap: '8px 12px', fontSize: '13px' }}>
              <span style={{ color: 'var(--color-text-secondary)' }}>Email đăng nhập:</span>
              <strong style={{ wordBreak: 'break-all' }}>{detailStaff.email}</strong>
              <span style={{ color: 'var(--color-text-secondary)' }}>Trạng thái:</span>
              <span>
                {detailStaff.status === 'ACTIVE' ? 'Hoạt động (ACTIVE)' : 'Ngừng hoạt động (INACTIVE)'}
              </span>
              <span style={{ color: 'var(--color-text-secondary)' }}>Xác thực email:</span>
              <span>
                {detailStaff.emailVerifiedAt
                  ? `Đã xác thực (${formatDateTimeVi(detailStaff.emailVerifiedAt)})`
                  : 'Chưa xác thực'}
              </span>
              <span style={{ color: 'var(--color-text-secondary)' }}>Quản trị viên quản lý:</span>
              <span>
                {detailStaff.managedByAdminEmail || (detailStaff.managedByAdminId ? `#${detailStaff.managedByAdminId}` : '—')}
              </span>
              <span style={{ color: 'var(--color-text-secondary)' }}>Ngày tạo:</span>
              <span>{formatDateTimeVi(detailStaff.createdAt)}</span>
              <span style={{ color: 'var(--color-text-secondary)' }}>Cập nhật lần cuối:</span>
              <span>{formatDateTimeVi(detailStaff.updatedAt)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
              <button
                type="button"
                onClick={() => setDetailStaff(null)}
                className="btn btn-md btn-outline-neutral"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UC-27.4: Compact Create Modal */}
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
                Tạo tài khoản nhân viên mới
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

            <label style={fieldLabelStyle}>
              <span>Email nhân viên *</span>
              <input
                type="email"
                required
                maxLength={254}
                placeholder="VD: staff@bookstore.vn"
                value={createEmail}
                onChange={(e) => setCreateEmail(e.target.value)}
                disabled={submitting}
                style={fieldInputStyle}
              />
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <label style={fieldLabelStyle}>
                <span>Mật khẩu khởi tạo *</span>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    type={showCreatePassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    maxLength={100}
                    placeholder="Tối thiểu 6 ký tự"
                    value={createPassword}
                    onChange={(e) => setCreatePassword(e.target.value)}
                    disabled={submitting}
                    style={{ ...fieldInputStyle, paddingRight: '52px' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCreatePassword((v) => !v)}
                    style={{
                      position: 'absolute',
                      right: '8px',
                      border: 'none',
                      background: 'none',
                      fontSize: '12px',
                      fontWeight: 600,
                      color: 'var(--color-brand-teal)',
                      cursor: 'pointer',
                    }}
                  >
                    {showCreatePassword ? 'Ẩn' : 'Hiện'}
                  </button>
                </div>
              </label>

              <label style={fieldLabelStyle}>
                <span>Xác nhận mật khẩu *</span>
                <input
                  type={showCreatePassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  maxLength={100}
                  placeholder="Nhập lại mật khẩu"
                  value={createConfirmPassword}
                  onChange={(e) => setCreateConfirmPassword(e.target.value)}
                  disabled={submitting}
                  style={fieldInputStyle}
                />
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                disabled={submitting}
                className="btn btn-md btn-outline-neutral"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="btn btn-md btn-primary"
              >
                {submitting ? 'Đang lưu...' : 'Tạo tài khoản'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminLayout>
  );
};