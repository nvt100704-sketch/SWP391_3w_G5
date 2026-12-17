import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from './Alert';
import {
  VoucherItem,
  copyTextToClipboard,
  formatDateTimeVi,
  formatDiscountLabel,
  formatShortDiscount,
  formatVnd,
  voucherApi,
} from '../api/voucherApi';

interface SavedVoucherListProps {
  items?: VoucherItem[];
  loading?: boolean;
  showExploreLink?: boolean;
}

export const SavedVoucherList: React.FC<SavedVoucherListProps> = ({
  items,
  loading: externalLoading,
  showExploreLink = true,
}) => {
  const isControlled = items !== undefined;
  const [internalItems, setInternalItems] = useState<VoucherItem[]>([]);
  const [internalLoading, setInternalLoading] = useState(!isControlled);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    if (isControlled) return;
    let active = true;
    setInternalLoading(true);
    setError('');
    voucherApi
      .getSavedVouchers()
      .then((list) => {
        if (active) setInternalItems(list);
      })
      .catch(() => {
        if (active) setError('Không thể tải danh sách voucher đã lưu. Vui lòng thử lại.');
      })
      .finally(() => {
        if (active) setInternalLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isControlled]);

  const list = isControlled ? items : internalItems;
  const isLoading = isControlled ? Boolean(externalLoading) : internalLoading;

  const handleCopyCode = async (voucher: VoucherItem) => {
    const ok = await copyTextToClipboard(voucher.code);
    if (ok) {
      setCopiedId(voucher.voucherId);
      window.setTimeout(() => {
        setCopiedId((current) => (current === voucher.voucherId ? null : current));
      }, 2000);
    }
  };

  if (error) {
    return <Alert type="error" message={error} />;
  }

  if (isLoading) {
    return (
      <div style={{ padding: '24px', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: '13px' }}>
        Đang tải danh sách voucher đã lưu...
      </div>
    );
  }

  if (list.length === 0) {
    return (
      <div
        style={{
          padding: '32px 16px',
          textAlign: 'center',
          color: 'var(--color-text-secondary)',
          fontSize: '14px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '10px',
        }}
      >
        <span>Bạn chưa lưu mã giảm giá nào.</span>
        {showExploreLink && (
          <Link
            to="/vouchers"
            style={{
              padding: '8px 16px',
              borderRadius: '6px',
              backgroundColor: 'var(--color-action-orange)',
              color: '#FFFFFF',
              textDecoration: 'none',
              fontFamily: 'var(--font-brand)',
              fontSize: '13px',
              fontWeight: 600,
            }}
          >
            Khám phá Kho Voucher
          </Link>
        )}
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
        gap: '14px',
      }}
    >
      {list.map((v) => {
        const isCopied = copiedId === v.voucherId;
        return (
          <div
            key={v.voucherId}
            style={{
              border: '1px solid var(--color-border-subtle)',
              borderRadius: '8px',
              display: 'flex',
              overflow: 'hidden',
              backgroundColor: '#FFFFFF',
              opacity: v.usable ? 1 : 0.65,
            }}
          >
            <div
              style={{
                width: '108px',
                backgroundColor: v.usable ? 'var(--color-brand-teal)' : '#6B7280',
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
              <span
                style={{
                  fontSize: '15px',
                  fontWeight: 700,
                  color: v.usable ? 'var(--color-accent-lime)' : '#E5E7EB',
                }}
              >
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
                  HSD: {formatDateTimeVi(v.endsAt)}
                </div>
                {v.savedAt && (
                  <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                    Đã lưu: {formatDateTimeVi(v.savedAt)}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                <span
                  style={{
                    padding: '3px 8px',
                    borderRadius: '999px',
                    fontSize: '11px',
                    fontWeight: 700,
                    backgroundColor: v.used ? '#FEF3C7' : v.usable ? '#ECFDF5' : '#F3F4F6',
                    color: v.used ? '#B45309' : v.usable ? '#047857' : '#6B7280',
                  }}
                >
                  {v.used
                    ? v.usageLimitPerCustomer > 1
                      ? 'Đã hết lượt'
                      : 'Đã sử dụng'
                    : v.usable
                      ? v.usageLimitPerCustomer > 1
                        ? `Còn ${v.remainingCustomerUses}/${v.usageLimitPerCustomer} lượt`
                        : 'Có thể dùng'
                      : 'Hết hạn / Tạm ngưng'}
                </span>

                {v.usable && !v.used && (
                  <button
                    type="button"
                    onClick={() => handleCopyCode(v)}
                    style={{
                      padding: '5px 12px',
                      borderRadius: '6px',
                      border: isCopied ? '1px solid #10B981' : '1px solid var(--color-action-orange)',
                      backgroundColor: isCopied ? '#ECFDF5' : '#FFF7ED',
                      color: isCopied ? '#047857' : 'var(--color-action-orange)',
                      fontFamily: 'var(--font-brand)',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {isCopied ? '✓ Đã sao chép' : 'Sao chép mã'}
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
