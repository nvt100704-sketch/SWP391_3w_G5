import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { PagedStaffResponse, StaffDetail, staffApi } from '../../api/staffApi';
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

  // UC-27.2: View Staff Details modal state
  const [selectedStaffId, setSelectedStaffId] = useState<number | null>(null);
  const [detailStaff, setDetailStaff] = useState<StaffDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [detailError, setDetailError] = useState<string>('');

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

  const handleOpenStaffDetail = async (staffId: number) => {
    setSelectedStaffId(staffId);
    setDetailStaff(null);
    setDetailError('');
    setDetailLoading(true);
    try {
      const detail = await staffApi.getStaffDetail(staffId);
      setDetailStaff(detail);
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data?.message) {
        setDetailError(err.response.data.message);
      } else {
        setDetailError('Không thể tải chi tiết tài khoản nhân viên.');
      }
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCloseStaffDetail = () => {
    setSelectedStaffId(null);
    setDetailStaff(null);
    setDetailError('');
    setDetailLoading(false);
  };

  const handleResetFilters = () => {
    setKeyword('');
    setDebouncedKeyword('');
    setStatusFilter('');
    setPage(0);
  };

  const staffList = data?.items ?? [];
  const hasActiveFilters = Boolean(keyword.trim() || statusFilter);

  return (
    <AdminLayout title="Quản lý nhân viên">
      {notice && <Alert type="success" message={notice} />}
      {error && <Alert type="error" message={error} />}

      {/* Toolbar: Search, Status Filter (UC-27.3), Create (Ready for UC-27.4) */}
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
            <option value="ACTIVE">Hoạt động (ACTIVE)</option>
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

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {data && (
            <span style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
              Tổng cộng: <strong>{data.totalElements}</strong> nhân viên
            </span>
          )}
          <button
            type="button"
            onClick={() => setNotice('Tính năng tạo tài khoản nhân viên sẽ được kích hoạt ở UC-27.4.')}
            className="btn btn-md btn-primary"
          >
            + Tạo tài khoản nhân viên
          </button>
        </div>
      </section>

      {/* Staff Table (UC-27.1 & UC-27.3) */}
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
            {hasActiveFilters
              ? 'Không tìm thấy tài khoản nhân viên nào khớp với bộ lọc hiện tại.'
              : 'Chưa có tài khoản nhân viên nào phù hợp.'}
          </div>
        ) : (
          <>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#F9FAFB', borderBottom: '1px solid #E5E7EB', textAlign: 'left' }}>
                  <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                    ID
                  </th>
                  <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                    Email nhân viên
                  </th>
                  <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                    Xác thực email
                  </th>
                  <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                    Ngày tạo
                  </th>
                  <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                    Cập nhật lần cuối
                  </th>
                  <th style={{ padding: '12px 16px', color: 'var(--color-text-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                    Trạng thái
                  </th>
                  <th
                    style={{
                      padding: '12px 16px',
                      color: 'var(--color-text-secondary)',
                      fontWeight: 600,
                      textAlign: 'right',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody>
                {staffList.map((staff) => {
                  const isActive = staff.status === 'ACTIVE';
                  const isVerified = Boolean(staff.emailVerifiedAt);
                  return (
                    <tr key={staff.staffId} style={{ borderBottom: '1px solid #F3F4F6' }}>
                      <td style={{ padding: '12px 16px', fontWeight: 700, color: 'var(--color-brand-teal)', whiteSpace: 'nowrap' }}>
                        #{staff.staffId}
                      </td>
                      <td style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                        {staff.email}
                      </td>
                      <td style={{ padding: '12px 16px', whiteSpace: 'nowrap' }}>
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
                      <td style={{ padding: '12px 16px', whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '4px 10px',
                            borderRadius: '999px',
                            border: isActive ? '1px solid #A7F3D0' : '1px solid #FECACA',
                            fontSize: '11px',
                            fontWeight: 700,
                            backgroundColor: isActive ? '#ECFDF5' : '#FEF2F2',
                            color: isActive ? '#047857' : '#DC2626',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <span
                            style={{
                              width: '7px',
                              height: '7px',
                              borderRadius: '50%',
                              backgroundColor: isActive ? '#10B981' : '#EF4444',
                            }}
                          />
                          {isActive ? 'Hoạt động' : 'Ngừng hoạt động'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                          <button
                            type="button"
                            onClick={() => handleOpenStaffDetail(staff.staffId)}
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

            {/* Pagination Footer */}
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
                  Trang <strong>{data.page + 1}</strong> / {data.totalPages}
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

      {/* UC-27.2: View Staff Details Modal */}
      {selectedStaffId !== null && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={handleCloseStaffDetail}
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
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '520px',
              backgroundColor: '#FFFFFF',
              borderRadius: '10px',
              padding: '22px 24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              boxShadow: '0 10px 25px rgba(0, 0, 0, 0.15)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F3F4F6', paddingBottom: '12px' }}>
              <h2 style={{ margin: 0, fontSize: '17px', color: 'var(--color-brand-teal)' }}>
                Chi tiết tài khoản nhân viên #{selectedStaffId}
              </h2>
              <button
                type="button"
                onClick={handleCloseStaffDetail}
                aria-label="Đóng"
                style={{ border: 'none', background: 'none', fontSize: '20px', cursor: 'pointer', color: '#6B7280' }}
              >
                ×
              </button>
            </div>

            {detailLoading ? (
              <div style={{ padding: '24px 0', textAlign: 'center', fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                Đang tải thông tin chi tiết nhân viên...
              </div>
            ) : detailError ? (
              <Alert type="error" message={detailError} />
            ) : detailStaff ? (
              <div style={{ display: 'grid', gridTemplateColumns: '165px 1fr', gap: '12px 14px', fontSize: '13px', alignItems: 'center' }}>
                <span style={{ color: 'var(--color-text-secondary)' }}>Mã nhân viên:</span>
                <strong style={{ color: 'var(--color-brand-teal)' }}>#{detailStaff.staffId}</strong>

                <span style={{ color: 'var(--color-text-secondary)' }}>Email đăng nhập:</span>
                <strong style={{ color: 'var(--color-text-primary)', wordBreak: 'break-all' }}>
                  {detailStaff.email}
                </strong>

                <span style={{ color: 'var(--color-text-secondary)' }}>Trạng thái tài khoản:</span>
                <div>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '4px 10px',
                      borderRadius: '999px',
                      border: detailStaff.status === 'ACTIVE' ? '1px solid #A7F3D0' : '1px solid #FECACA',
                      fontSize: '11px',
                      fontWeight: 700,
                      backgroundColor: detailStaff.status === 'ACTIVE' ? '#ECFDF5' : '#FEF2F2',
                      color: detailStaff.status === 'ACTIVE' ? '#047857' : '#DC2626',
                    }}
                  >
                    <span
                      style={{
                        width: '7px',
                        height: '7px',
                        borderRadius: '50%',
                        backgroundColor: detailStaff.status === 'ACTIVE' ? '#10B981' : '#EF4444',
                      }}
                    />
                    {detailStaff.status === 'ACTIVE' ? 'Hoạt động (ACTIVE)' : 'Ngừng hoạt động (INACTIVE)'}
                  </span>
                </div>

                <span style={{ color: 'var(--color-text-secondary)' }}>Xác thực email:</span>
                <span>
                  {detailStaff.emailVerifiedAt
                    ? `Đã xác thực (${formatDateTimeVi(detailStaff.emailVerifiedAt)})`
                    : 'Chưa xác thực'}
                </span>

                <span style={{ color: 'var(--color-text-secondary)' }}>Quản trị viên quản lý:</span>
                <span>
                  {detailStaff.managedByAdminEmail
                    ? `${detailStaff.managedByAdminEmail} (#${detailStaff.managedByAdminId})`
                    : detailStaff.managedByAdminId
                      ? `Admin #${detailStaff.managedByAdminId}`
                      : '—'}
                </span>

                <span style={{ color: 'var(--color-text-secondary)' }}>Ngày tạo tài khoản:</span>
                <span>{formatDateTimeVi(detailStaff.createdAt)}</span>

                <span style={{ color: 'var(--color-text-secondary)' }}>Cập nhật lần cuối:</span>
                <span>{formatDateTimeVi(detailStaff.updatedAt)}</span>
              </div>
            ) : null}

            <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid #F3F4F6', paddingTop: '12px' }}>
              <button
                type="button"
                onClick={handleCloseStaffDetail}
                className="btn btn-md btn-outline-neutral"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};