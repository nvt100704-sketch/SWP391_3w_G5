import axiosClient from './axiosClient';

export type ReviewStatus = 'VISIBLE' | 'HIDDEN';

export interface ReviewReplyItem {
  replyId: number;
  repliedByStaffId: number | null;
  repliedByEmail: string | null;
  content: string;
  createdAt: string;
}

export interface ReviewItem {
  reviewId: number;
  productId: number;
  productName: string;
  productImageUrl: string | null;
  customerId: number;
  customerName: string;
  customerEmail: string | null;
  rating: number;
  content: string;
  status: ReviewStatus;
  createdAt: string;
  moderatedByEmail: string | null;
  moderatedAt: string | null;
  reply: ReviewReplyItem | null;
  ownReview: boolean;
}

export interface ProductReviewsData {
  averageRating: number;
  totalReviews: number;
  hasOrdered: boolean;
  canReview: boolean;
  myReview: ReviewItem | null;
  reviews: ReviewItem[];
}

export interface CreateReviewPayload {
  productId: number;
  rating: number;
  content: string;
}

export interface UpdateReviewPayload {
  rating: number;
  content: string;
}

export const formatReviewDateVi = (iso: string | null | undefined): string => {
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

export const feedbackApi = {
  // Customer (UC-14)
  getProductReviews: async (productId: number): Promise<ProductReviewsData> => {
    const res = await axiosClient.get<ProductReviewsData>(`/products/${productId}/reviews`);
    return res.data;
  },

  // UC-14.1: View Own Feedback
  getOwnReviews: async (): Promise<ReviewItem[]> => {
    const res = await axiosClient.get<ReviewItem[]>('/reviews/me');
    return res.data;
  },

  // UC-14.2: Create Feedback
  createReview: async (payload: CreateReviewPayload): Promise<ReviewItem> => {
    const res = await axiosClient.post<ReviewItem>('/reviews', payload);
    return res.data;
  },

  // UC-14.3: Update Own Feedback
  updateOwnReview: async (reviewId: number, payload: UpdateReviewPayload): Promise<ReviewItem> => {
    const res = await axiosClient.put<ReviewItem>(`/reviews/${reviewId}`, payload);
    return res.data;
  },

  // Staff / Admin (UC-24)
  // UC-24.1: View Feedback
  getAdminReviews: async (params?: {
    status?: string;
    rating?: number;
    keyword?: string;
  }): Promise<ReviewItem[]> => {
    const res = await axiosClient.get<ReviewItem[]>('/admin/reviews', { params });
    return res.data;
  },

  // UC-24.2: Hide Feedback
  hideReview: async (reviewId: number): Promise<ReviewItem> => {
    const res = await axiosClient.patch<ReviewItem>(`/admin/reviews/${reviewId}/hide`);
    return res.data;
  },

  unhideReview: async (reviewId: number): Promise<ReviewItem> => {
    const res = await axiosClient.patch<ReviewItem>(`/admin/reviews/${reviewId}/unhide`);
    return res.data;
  },

  // UC-24.3: Reply to Feedback
  replyToReview: async (reviewId: number, content: string): Promise<ReviewItem> => {
    const res = await axiosClient.post<ReviewItem>(`/admin/reviews/${reviewId}/reply`, { content });
    return res.data;
  },
};
