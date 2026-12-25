import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
  ApplyVoucherResult,
  VoucherItem,
  formatShortDiscount,
  formatVnd,
  voucherApi,
} from '../api/voucherApi';
import { ApiErrorResponse } from '../api/axiosClient';

interface VoucherApplyBoxProps {
  orderSubtotal: number;
  applied: Pick<ApplyVoucherResult, 'code' | 'orderSubtotal' | 'discountAmount'> | null;
  applying: boolean;
  onApplyingChange: (applying: boolean) => void;
  onAppliedChange: (result: ApplyVoucherResult | null) => void;
}

export const VoucherApplyBox: React.FC<VoucherApplyBoxProps> = ({
  orderSubtotal,
  applied,
  applying,
  onApplyingChange,
  onAppliedChange,
}) => {
  const [codeInput, setCodeInput] = useState(applied?.code ?? '');
  const [savedVouchers, setSavedVouchers] = useState<VoucherItem[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(true);
  const [savedError, setSavedError] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (applied?.code) {
      setCodeInput(applied.code);
    }
  }, [applied?.code]);

  useEffect(() => {
    let active = true;
    setSavedError('');
    voucherApi
      .getSavedVouchers()
      .then((list) => {
        if (active) setSavedVouchers(list.filter((v) => v.usable));
      })
      .catch((err) => {
        if (!active) return;
        setSavedVouchers([]);
        if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data?.message) {
          setSavedError(err.response.data.message);
        } else {
          setSavedError('Không thể tải danh sách voucher đã lưu.');
        }
      })
      .finally(() => {
        if (active) setLoadingSaved(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Recalculate or clear applied voucher when cart selection / subtotal changes
  useEffect(() => {
    if (!applied) return;
    if (orderSubtotal <= 0) {
      onAppliedChange(null);
      setError('');
      return;
    }
    if (Math.abs(applied.orderSubtotal - orderSubtotal) < 0.01) {
      return;
    }

    let cancelled = false;
    voucherApi
      .applyVoucher({ code: applied.code, orderSubtotal })
      .then((res) => {
        if (!cancelled) {
          onAppliedChange(res);
          setError('');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        onAppliedChange(null);
        if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data?.message) {
          setError(err.response.data.message);
        } else {
          setError('Mã giảm giá không còn đủ điều kiện cho đơn hàng hiện tại.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [orderSubtotal, applied, onAppliedChange]);

  const applyCode = async (rawCode: string) => {
    if (applying) return;
    setError('');
    const normalized = rawCode.trim().toUpperCase();
    if (!normalized) {
      setError('Vui lòng nhập mã giảm giá.');
      return;
    }
    if (orderSubtotal <= 0) {
      setError('Vui lòng chọn ít nhất một sản phẩm trong giỏ để áp dụng mã.');
      return;
    }

    onApplyingChange(true);
    try {
      const result = await voucherApi.applyVoucher({
        code: normalized,
        orderSubtotal,
      });
      setCodeInput(result.code);
      onAppliedChange(result);
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data?.message) {
        setError(err.response.data.message);
      } else {
        setError('Không thể áp dụng mã giảm giá. Vui lòng thử lại.');
      }
    } finally {
      onApplyingChange(false);
    }
  };

  const handleRemove = () => {
    onAppliedChange(null);
    setCodeInput('');
    setError('');
  };

  return (
    <div
      style={{
        borderTop: '1px solid var(--color-border-subtle)',
        borderBottom: '1px solid var(--color-border-subtle)',
        padding: '12px 0',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-brand-teal)' }}>
          Mã giảm giá
        </span>
        <Link
          to="/vouchers"
          style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-action-orange)', textDecoration: 'none' }}
        >
          Kho voucher ›
        </Link>
      </div>

      {/* Input code + Apply button */}
      <div style={{ display: 'flex', gap: '6px', width: '100%' }}>
        <input
          type="text"
          disabled={applying}
          value={codeInput}
          onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void applyCode(codeInput);
            }
          }}
          placeholder="Nhập hoặc dán mã..."
          style={{
            flex: 1,
            minWidth: 0,
            height: '36px',
            padding: '0 10px',
            borderRadius: '6px',
            border: '1px solid var(--color-border-subtle)',
            fontSize: '13px',
            boxSizing: 'border-box',
          }}
        />
        <button
          type="button"
          disabled={applying || orderSubtotal <= 0}
          onClick={() => void applyCode(codeInput)}
          style={{
            height: '36px',
            padding: '0 14px',
            borderRadius: '6px',
            border: 'none',
            backgroundColor: 'var(--color-brand-teal)',
            color: '#FFFFFF',
            fontFamily: 'var(--font-brand)',
            fontSize: '12px',
            fontWeight: 600,
            cursor: applying || orderSubtotal <= 0 ? 'not-allowed' : 'pointer',
            opacity: applying || orderSubtotal <= 0 ? 0.55 : 1,
            whiteSpace: 'nowrap',
          }}
        >
          {applying ? '...' : 'Áp dụng'}
        </button>
      </div>

      {/* Applied badge */}
      {applied && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            padding: '8px 10px',
            borderRadius: '6px',
            backgroundColor: '#ECFDF5',
            border: '1px solid #A7F3D0',
            fontSize: '12px',
            color: '#065F46',
          }}
        >
          <span>
            Đã áp dụng <strong>{applied.code}</strong> (−{formatVnd(applied.discountAmount)})
          </span>
          <button
            type="button"
            disabled={applying}
            onClick={handleRemove}
            style={{
              border: 'none',
              background: 'none',
              color: '#DC2626',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
              padding: 0,
            }}
          >
            Gỡ mã
          </button>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div style={{ fontSize: '12px', color: '#DC2626', lineHeight: '17px' }}>
          {error}
        </div>
      )}

      {/* Quick pick from Saved Vouchers (UC-17 + UC-18 synergy) */}
      {!loadingSaved && savedError && (
        <div style={{ fontSize: '12px', color: '#DC2626', lineHeight: '17px' }}>
          {savedError}
        </div>
      )}
      {!loadingSaved && savedVouchers.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-secondary)' }}>
            Voucher đã lưu của bạn:
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {savedVouchers.map((v) => {
              const isSelected = applied?.code === v.code;
              const eligible = orderSubtotal > 0 && orderSubtotal >= v.minOrderValue;
              const missingAmount = Math.max(0, v.minOrderValue - orderSubtotal);
              return (
                <div
                  key={v.voucherId}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '6px 8px',
                    borderRadius: '6px',
                    border: isSelected ? '1.5px solid var(--color-brand-teal)' : '1px dashed #FDBA74',
                    backgroundColor: isSelected ? '#ECFDF5' : eligible ? '#FFF7ED' : '#F9FAFB',
                    opacity: eligible || isSelected ? 1 : 0.72,
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1px', minWidth: 0 }}>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-text-primary)', display: 'inline-flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                      {v.code} · <span style={{ color: 'var(--color-action-orange)' }}>{formatShortDiscount(v)}</span>
                      {v.remainingCustomerUses > 1 && (
                        <span
                          style={{
                            padding: '1px 5px',
                            borderRadius: '999px',
                            backgroundColor: '#FFF1F2',
                            color: '#E11D48',
                            fontSize: '10px',
                            fontWeight: 700,
                          }}
                        >
                          x{v.remainingCustomerUses}
                        </span>
                      )}
                    </span>
                    <span style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                      {eligible
                        ? `Đơn từ ${formatVnd(v.minOrderValue)}`
                        : orderSubtotal <= 0
                          ? `Đơn từ ${formatVnd(v.minOrderValue)}`
                          : `Mua thêm ${formatVnd(missingAmount)}`}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!eligible || applying || isSelected}
                    onClick={() => void applyCode(v.code)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '5px',
                      border: 'none',
                      backgroundColor: isSelected
                        ? 'var(--color-brand-teal)'
                        : eligible
                          ? 'var(--color-action-orange)'
                          : '#D1D5DB',
                      color: '#FFFFFF',
                      fontSize: '11px',
                      fontWeight: 600,
                      cursor: !eligible || applying || isSelected ? 'default' : 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {isSelected ? 'Đang dùng' : 'Dùng'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
