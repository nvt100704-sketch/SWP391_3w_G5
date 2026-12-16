import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { Alert } from '../components/Alert';
import {
  VoucherItem,
  copyTextToClipboard,
  formatDateTimeVi,
  formatDiscountLabel,
  formatShortDiscount,
  formatVnd,
  voucherApi,
} from '../api/voucherApi';
import { ApiErrorResponse } from '../api/axiosClient';
import { authStorage } from '../utils/authStorage';

export const VoucherPage: React.FC = () => {
  const navigate = useNavigate();
  const user = authStorage.getUser();
  const isCustomer = user?.role === 'CUSTOMER';

  const [vouchers, setVouchers] = useState<VoucherItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const availList = await voucherApi.getAvailableVouchers();
      setVouchers(availList);
    } catch {
      setError('Không thể tải danh sách mã giảm giá. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }, [isCustomer]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCopyCode = async (voucher: VoucherItem) => {
    const ok = await copyTextToClipboard(voucher.code);
    if (ok) {
      setCopiedId(voucher.voucherId);
      window.setTimeout(() => {
        setCopiedId((current) => (current === voucher.voucherId ? null : current));
      }, 2000);
    }
  };

  // UC-16: Save Vouchers
  const handleSaveVoucher = async (voucher: VoucherItem) => {
    setNotice('');
    setError('');
    if (!user) {
      navigate('/login');
      return;
    }
    if (!isCustomer) {
      setError('Chỉ tài khoản khách hàng mới có thể lưu mã giảm giá.');
      return;
    }
    setSavingId(voucher.voucherId);
    try {
      const savedItem = await voucherApi.saveVoucher(voucher.voucherId);
      setVouchers((prev) =>
        prev.map((item) =>
          item.voucherId === voucher.voucherId
            ? { ...item, saved: true, savedAt: savedItem.savedAt }
            : item
        )
      );
      setNotice(`Đã lưu mã giảm giá ${voucher.code} vào ví voucher của bạn.`);
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data?.message) {
        setError(err.response.data.message);
      } else {
        setError('Không thể lưu mã giảm giá. Vui lòng thử lại.');
      }
    } finally {
      setSavingId(null);
    }
  };

  const handleOpenSavedTab = () => {
    setNotice('');
    setError('');
    if (!user) {
      navigate('/login');
      return;
    }
    if (!isCustomer) {
      setError('Chỉ tài khoản khách hàng mới có ví voucher đã lưu.');
      return;
    }
    navigate('/customer/vouchers');
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: '#F0F0F0' }}>
      <Header />

      <main
        style={{
          maxWidth: '1240px',
          width: '100%',
          margin: '0 auto',
          padding: '20px 16px 40px',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        <section
          style={{
            backgroundColor: 'var(--color-brand-teal)',
            color: '#FFFFFF',
            borderRadius: '10px',
            padding: '22px 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontFamily: 'var(--font-brand)', fontSize: '22px', fontWeight: 700 }}>
              Kho Mã Giảm Giá BookStore
            </h1>
            <p style={{ margin: '6px 0 0', fontSize: '13px', opacity: 0.9 }}>
              Lưu mã ưu đãi về ví riêng hoặc sao chép để sử dụng khi thanh toán.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <span
              style={{
                padding: '8px 16px',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: 'var(--color-accent-lime)',
                color: 'var(--color-brand-teal)',
                fontFamily: 'var(--font-brand)',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Voucher có sẵn ({vouchers.length})
            </span>
            <button
              type="button"
              onClick={handleOpenSavedTab}
              style={{
                padding: '8px 16px',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: 'rgba(255,255,255,0.16)',
                color: '#FFFFFF',
                fontFamily: 'var(--font-brand)',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Ví voucher
            </button>
          </div>
        </section>

        {notice && <Alert type="success" message={notice} />}
        {error && <Alert type="error" message={error} />}

        <section
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '8px',
            padding: '20px',
          }}
        >
          {loading ? (
            <div style={{ padding: '24px', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: '13px' }}>
              Đang tải mã giảm giá...
            </div>
          ) : vouchers.length === 0 ? (
            <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: '14px' }}>
              Hiện chưa có mã giảm giá nào đang áp dụng.
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                gap: '14px',
              }}
            >
              {vouchers.map((v) => {
                const isCopied = copiedId === v.voucherId;
                const isSaving = savingId === v.voucherId;
                return (
                  <div
                    key={v.voucherId}
                    style={{
                      border: '1px solid var(--color-border-subtle)',
                      borderRadius: '8px',
                      display: 'flex',
                      overflow: 'hidden',
                      backgroundColor: '#FFFFFF',
                    }}
                  >
                    <div
                      style={{
                        width: '108px',
                        backgroundColor: 'var(--color-brand-teal)',
                        color: '#FFFFFF',
                        padding: '14px 10px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center',
                        gap: '4px',
                        borderRight: '2px dashed #FFFFFF',
                      }}
                    >
                      <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--color-accent-lime)' }}>
                        {formatShortDiscount(v)}
                      </span>
                      <span style={{ fontSize: '11px', opacity: 0.9, wordBreak: 'break-all' }}>{v.code}</span>
                    </div>

                    <div
                      style={{
                        flex: 1,
                        padding: '12px 14px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '8px',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                          {v.name}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--color-action-orange)', fontWeight: 600 }}>
                          {formatDiscountLabel(v)}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                          Đơn tối thiểu: <strong>{formatVnd(v.minOrderValue)}</strong>
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                          Hiệu lực: {formatDateTimeVi(v.startsAt)} → {formatDateTimeVi(v.endsAt)}
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(v)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '5px 12px',
                            borderRadius: '6px',
                            border: isCopied ? '1px solid #10B981' : '1px solid var(--color-border-subtle)',
                            backgroundColor: isCopied ? '#ECFDF5' : '#FFFFFF',
                            color: isCopied ? '#047857' : 'var(--color-text-primary)',
                            fontFamily: 'var(--font-brand)',
                            fontSize: '12px',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          {isCopied ? '✓ Đã sao chép' : 'Sao chép mã'}
                        </button>

                        <button
                          type="button"
                          disabled={v.saved || isSaving}
                          onClick={() => handleSaveVoucher(v)}
                          style={{
                            padding: '5px 14px',
                            borderRadius: '6px',
                            border: v.saved ? '1px solid var(--color-brand-teal)' : 'none',
                            backgroundColor: v.saved ? '#ECFDF5' : 'var(--color-action-orange)',
                            color: v.saved ? 'var(--color-brand-teal)' : '#FFFFFF',
                            fontFamily: 'var(--font-brand)',
                            fontSize: '12px',
                            fontWeight: 600,
                            cursor: v.saved || isSaving ? 'default' : 'pointer',
                            opacity: isSaving ? 0.65 : 1,
                          }}
                        >
                          {v.saved ? '✓ Đã lưu' : isSaving ? 'Đang lưu...' : 'Lưu mã'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
};
