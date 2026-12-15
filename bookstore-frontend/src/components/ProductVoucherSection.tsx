import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  VoucherItem,
  copyTextToClipboard,
  formatDateTimeVi,
  formatShortDiscount,
  formatVnd,
  voucherApi,
} from '../api/voucherApi';

interface ProductVoucherSectionProps {
  orderAmount: number;
}

export const ProductVoucherSection: React.FC<ProductVoucherSectionProps> = ({ orderAmount }) => {
  const [vouchers, setVouchers] = useState<VoucherItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    voucherApi
      .getAvailableVouchers(orderAmount)
      .then((list) => {
        if (active) setVouchers(list);
      })
      .catch(() => {
        if (active) setVouchers([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderAmount]);

  const handleCopyCode = async (voucher: VoucherItem) => {
    const ok = await copyTextToClipboard(voucher.code);
    if (ok) {
      setCopiedId(voucher.voucherId);
      window.setTimeout(() => {
        setCopiedId((current) => (current === voucher.voucherId ? null : current));
      }, 2000);
    }
  };

  return (
    <div
      style={{
        marginTop: '4px',
        paddingTop: '14px',
        borderTop: '1px solid var(--color-border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <span
          style={{
            fontSize: '13px',
            fontWeight: 700,
            color: 'var(--color-brand-teal)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
            <path d="M13 5v2" />
            <path d="M13 17v2" />
            <path d="M13 11v2" />
          </svg>
          Mã giảm giá phù hợp
          <span style={{ fontSize: '11px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
            (tạm tính {formatVnd(orderAmount)})
          </span>
        </span>
        <Link
          to="/vouchers"
          style={{
            fontSize: '12px',
            fontWeight: 600,
            color: 'var(--color-action-orange)',
            textDecoration: 'none',
          }}
        >
          Xem tất cả ›
        </Link>
      </div>

      {loading ? (
        <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Đang tải mã giảm giá...</div>
      ) : vouchers.length === 0 ? (
        <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
          Chưa có mã giảm giá phù hợp cho mức giá {formatVnd(orderAmount)}.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {vouchers.slice(0, 3).map((v) => {
            const isCopied = copiedId === v.voucherId;
            return (
              <div
                key={v.voucherId}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '8px 12px',
                  borderRadius: '6px',
                  border: '1px dashed #FDBA74',
                  backgroundColor: '#FFF7ED',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '190px' }}>
                  <span
                    style={{
                      padding: '4px 8px',
                      borderRadius: '4px',
                      backgroundColor: 'var(--color-action-orange)',
                      color: '#FFFFFF',
                      fontSize: '11px',
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {formatShortDiscount(v)}
                  </span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                      {v.code} — {v.name}
                    </span>
                    <span style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                      Đơn tối thiểu {formatVnd(v.minOrderValue)} · HSD: {formatDateTimeVi(v.endsAt)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopyCode(v)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '5px',
                    border: isCopied ? '1px solid #10B981' : '1px solid var(--color-action-orange)',
                    backgroundColor: isCopied ? '#ECFDF5' : '#FFFFFF',
                    color: isCopied ? '#047857' : 'var(--color-action-orange)',
                    fontFamily: 'var(--font-brand)',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {isCopied ? '✓ Đã sao chép' : 'Sao chép'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
