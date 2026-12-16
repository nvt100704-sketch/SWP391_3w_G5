import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { PagedStaffResponse, StaffResponse, staffApi } from '../../api/staffApi';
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

  // Placeholder states ready for UC-27.2 (Detail), UC-27.3 (Search), UC-27.4 (Create)
  const [keyword, setKeyword] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [detailStaff, setDetailStaff] = useState<StaffResponse | null>(null);

  const loadStaffAccounts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await staffApi.getStaffAccounts({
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
  }, [page]);

  useEffect(() => {
    loadStaffAccounts();
  }, [loadStaffAccounts]);

  const staffList = data?.items ?? [];

  return (
    <AdminLayout title="Quản lý nhân viên">
      {notice && <Alert type="success" message={notice} />}
      {error && <Alert type="error" message={error} />}

      {/* Toolbar: Search, Status Filter, Create (Ready for UC-27.3 & UC-27.4) */}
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
            onChange={(e) => setStatusFilter(e.target.value)}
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

      {/* Staff Table (UC-27.1) */}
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
                            onClick={() => setDetailStaff(staff)}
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

      {/* Quick Detail Preview Modal (foundation for UC-27.2) */}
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
              maxWidth: '480px',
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
                Chi tiết nhân viên #{detailStaff.staffId}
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
              <span style={{ color: 'var(--color-text-secondary)' }}>Mã nhân viên:</span>
              <strong>#{detailStaff.staffId}</strong>
              <span style={{ color: 'var(--color-text-secondary)' }}>Email:</span>
              <strong>{detailStaff.email}</strong>
              <span style={{ color: 'var(--color-text-secondary)' }}>Trạng thái:</span>
              <span>
                {detailStaff.status === 'ACTIVE' ? 'Hoạt động (ACTIVE)' : 'Ngừng hoạt động (INACTIVE)'}
              </span>
              <span style={{ color: 'var(--color-text-secondary)' }}>Xác thực email:</span>
              <span>{detailStaff.emailVerifiedAt ? formatDateTimeVi(detailStaff.emailVerifiedAt) : 'Chưa xác thực'}</span>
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
    </AdminLayout>
  );
};