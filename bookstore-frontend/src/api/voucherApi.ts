import axiosClient from './axiosClient';

export type DiscountType = 'PERCENTAGE' | 'FIXED_AMOUNT';
export type VoucherStatus = 'ACTIVE' | 'INACTIVE';

export interface VoucherItem {
  voucherId: number;
  code: string;
  name: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderValue: number;
  maxDiscount: number | null;
  usageLimit: number;
  usageLimitPerCustomer: number;
  startsAt: string;
  endsAt: string;
  status: VoucherStatus;
  createdByAdminId: number | null;
  createdByEmail: string | null;
  saved: boolean;
  savedAt: string | null;
  usable: boolean;
  used: boolean;
  customerUsedCount: number;
  remainingCustomerUses: number;
}

export interface CreateVoucherPayload {
  code: string;
  name: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderValue: number;
  maxDiscount: number | null;
  usageLimit: number;
  usageLimitPerCustomer: number;
  startsAt: string;
  endsAt: string;
  status?: VoucherStatus;
}

export interface ApplyVoucherPayload {
  code: string;
  orderSubtotal: number;
}

export interface ApplyVoucherResult {
  voucherId: number;
  code: string;
  name: string;
  discountType: DiscountType;
  discountValue: number;
  orderSubtotal: number;
  discountAmount: number;
  finalAmount: number;
  message: string;
}

export const formatVnd = (amount: number): string =>
  `${new Intl.NumberFormat('vi-VN').format(Math.round(amount))} ₫`;

export const formatDiscountLabel = (
  voucher: Pick<VoucherItem, 'discountType' | 'discountValue' | 'maxDiscount'>
): string => {
  if (voucher.discountType === 'PERCENTAGE') {
    return voucher.maxDiscount
      ? `Giảm ${voucher.discountValue}% (tối đa ${formatVnd(voucher.maxDiscount)})`
      : `Giảm ${voucher.discountValue}%`;
  }
  return `Giảm ${formatVnd(voucher.discountValue)}`;
};

export const formatShortDiscount = (
  voucher: Pick<VoucherItem, 'discountType' | 'discountValue'>
): string => {
  if (voucher.discountType === 'PERCENTAGE') {
    return `Giảm ${voucher.discountValue}%`;
  }
  if (voucher.discountValue >= 1000 && voucher.discountValue % 1000 === 0) {
    return `Giảm ${voucher.discountValue / 1000}K`;
  }
  return `Giảm ${formatVnd(voucher.discountValue)}`;
};

export const formatDateTimeVi = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

export const copyTextToClipboard = async (text: string): Promise<boolean> => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
};

const APPLIED_VOUCHER_KEY = 'bookstore_applied_voucher_code';

export const appliedVoucherStorage = {
  get: (): string | null => {
    try {
      const code = sessionStorage.getItem(APPLIED_VOUCHER_KEY);
      return code && code.trim() ? code.trim().toUpperCase() : null;
    } catch {
      return null;
    }
  },
  set: (code: string | null): void => {
    try {
      if (code && code.trim()) {
        sessionStorage.setItem(APPLIED_VOUCHER_KEY, code.trim().toUpperCase());
      } else {
        sessionStorage.removeItem(APPLIED_VOUCHER_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  },
  clear: (): void => {
    try {
      sessionStorage.removeItem(APPLIED_VOUCHER_KEY);
    } catch {
      // Ignore storage errors
    }
  },
};

export const voucherApi = {
  // UC-15: View Available Vouchers (optional filter by orderAmount)
  getAvailableVouchers: async (orderAmount?: number): Promise<VoucherItem[]> => {
    const res = await axiosClient.get<VoucherItem[]>('/vouchers/available', {
      params: orderAmount !== undefined ? { orderAmount } : undefined,
    });
    return res.data;
  },

  // UC-16: Save Vouchers
  saveVoucher: async (voucherId: number): Promise<VoucherItem> => {
    const res = await axiosClient.post<VoucherItem>(`/vouchers/${voucherId}/save`);
    return res.data;
  },

  // UC-17: View Saved Vouchers
  getSavedVouchers: async (): Promise<VoucherItem[]> => {
    const res = await axiosClient.get<VoucherItem[]>('/vouchers/saved');
    return res.data;
  },

  // UC-18: Apply Vouchers
  applyVoucher: async (payload: ApplyVoucherPayload): Promise<ApplyVoucherResult> => {
    const res = await axiosClient.post<ApplyVoucherResult>('/vouchers/apply', payload);
    return res.data;
  },

  // UC-29.1
  getAdminVouchers: async (params?: { status?: string; keyword?: string }): Promise<VoucherItem[]> => {
    const res = await axiosClient.get<VoucherItem[]>('/admin/vouchers', { params });
    return res.data;
  },

  // UC-29.2
  getAdminVoucherDetail: async (voucherId: number): Promise<VoucherItem> => {
    const res = await axiosClient.get<VoucherItem>(`/admin/vouchers/${voucherId}`);
    return res.data;
  },

  // UC-28.3
  createVoucher: async (payload: CreateVoucherPayload): Promise<VoucherItem> => {
    const res = await axiosClient.post<VoucherItem>('/admin/vouchers', payload);
    return res.data;
  },

  // Edit voucher
  updateVoucher: async (voucherId: number, payload: CreateVoucherPayload): Promise<VoucherItem> => {
    const res = await axiosClient.put<VoucherItem>(`/admin/vouchers/${voucherId}`, payload);
    return res.data;
  },

  // UC-28.4
  deleteVoucher: async (voucherId: number): Promise<void> => {
    await axiosClient.delete(`/admin/vouchers/${voucherId}`);
  },

  // Toggle status (ACTIVE <-> INACTIVE)
  updateVoucherStatus: async (voucherId: number, status: VoucherStatus): Promise<VoucherItem> => {
    const res = await axiosClient.patch<VoucherItem>(`/admin/vouchers/${voucherId}/status`, { status });
    return res.data;
  },
};
