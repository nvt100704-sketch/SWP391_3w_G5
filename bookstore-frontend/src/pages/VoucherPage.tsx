import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { Alert } from '../components/Alert';
import { SavedVoucherList } from '../components/SavedVoucherList';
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

type TabKey = 'available' | 'saved';

export const VoucherPage: React.FC = () => {
  const navigate = useNavigate();
  const user = authStorage.getUser();
  const isCustomer = user?.role === 'CUSTOMER';

  const [tab, setTab] = useState<TabKey>('available');
  const [vouchers, setVouchers] = useState<VoucherItem[]>([]);
  const [savedVouchers, setSavedVouchers] = useState<VoucherItem[]>([]);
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
      if (isCustomer) {
        const savedList = await voucherApi.getSavedVouchers();
        setSavedVouchers(savedList);
      } else {
        setSavedVouchers([]);
      }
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
      setSavedVouchers((prev) => [savedItem, ...prev.filter((item) => item.voucherId !== savedItem.voucherId)]);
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
    setTab('saved');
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
            <button
              type="button"
              onClick={() => setTab('available')}
              style={{
                padding: '8px 16px',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: tab === 'available' ? 'var(--color-accent-lime)' : 'rgba(255,255,255,0.16)',
                color: tab === 'available' ? 'var(--color-brand-teal)' : '#FFFFFF',
                fontFamily: 'var(--font-brand)',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Voucher có sẵn ({vouchers.length})
            </button>
            <button
              type="button"
              onClick={handleOpenSavedTab}
              style={{
                padding: '8px 16px',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: tab === 'saved' ? 'var(--color-accent-lime)' : 'rgba(255,255,255,0.16)',
                color: tab === 'saved' ? 'var(--color-brand-teal)' : '#FFFFFF',
                fontFamily: 'var(--font-brand)',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Voucher đã lưu ({savedVouchers.length})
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
          {tab === 'saved' ? (
            <SavedVoucherList items={savedVouchers} loading={loading} showExploreLink={false} />
          ) : loading ? (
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
                      opacity: v.used ? 0.65 : 1,
                    }}
                  >
                    <div
                      style={{
                        width: '108px',
                        backgroundColor: v.used ? '#6B7280' : 'var(--color-brand-teal)',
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
                      <span style={{ fontSize: '15px', fontWeight: 700, color: v.used ? '#E5E7EB' : 'var(--color-accent-lime)' }}>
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
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                          <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                            {v.name}
                          </div>
                          {!v.used && v.remainingCustomerUses > 1 && (
                            <span
                              style={{
                                padding: '2px 7px',
                                borderRadius: '999px',
                                backgroundColor: '#FFF1F2',
                                color: '#E11D48',
                                fontSize: '11px',
                                fontWeight: 700,
                                whiteSpace: 'nowrap',
                              }}
                            >
                              x{v.remainingCustomerUses}
                            </span>
                          )}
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
                        {v.used ? (
                          <span
                            style={{
                              padding: '4px 10px',
                              borderRadius: '999px',
                              backgroundColor: '#FEF3C7',
                              color: '#B45309',
                              fontSize: '12px',
                              fontWeight: 700,
                            }}
                          >
                            {v.usageLimitPerCustomer > 1 ? 'Đã hết lượt' : 'Đã sử dụng'}
                          </span>
                        ) : (
                          <>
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
                          </>
                        )}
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
