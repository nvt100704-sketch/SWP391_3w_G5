import axiosClient from './axiosClient';

export interface NotificationPage<T> {
  items: T[];
  page: number;
  totalPages: number;
  totalElements: number;
}

export interface InboxNotification {
  notificationId: number;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
}

export interface NotificationRecipient {
  customerId: number;
  fullName: string;
  email: string;
}

export interface StaffNotification extends Omit<InboxNotification, 'read'> {
  recipient: NotificationRecipient;
  creatorEmail: string;
}

interface CreateNotification {
  allCustomers: boolean;
  recipientIds: number[];
  title: string;
  message: string;
}

const staffPath = '/staff/notifications';
const inboxPath = '/customer/notifications';
const READ_BATCH_SIZE = 1000;

export const notificationsChangedEvent = 'notifications-changed';

export const notificationApi = {
  inbox: async (page: number, signal: AbortSignal) =>
    (await axiosClient.get<NotificationPage<InboxNotification>>(inboxPath, { params: { page }, signal })).data,
  unreadCount: async (signal: AbortSignal) =>
    (await axiosClient.get<{ count: number }>(`${inboxPath}/unread-count`, { signal })).data.count,
  markRead: async (ids: number[]) => {
    const requests = [];
    for (let start = 0; start < ids.length; start += READ_BATCH_SIZE) {
      requests.push(axiosClient.patch(`${inboxPath}/read`, { notificationIds: ids.slice(start, start + READ_BATCH_SIZE) }, {
        adapter: 'fetch',
        fetchOptions: { keepalive: true },
      }));
    }
    await Promise.allSettled(requests);
    window.dispatchEvent(new Event(notificationsChangedEvent));
  },
  list: async (page: number, signal: AbortSignal) =>
    (await axiosClient.get<NotificationPage<StaffNotification>>(staffPath, { params: { page }, signal })).data,
  recipients: async (page: number, keyword: string, signal: AbortSignal) =>
    (await axiosClient.get<NotificationPage<NotificationRecipient>>(`${staffPath}/recipients`, { params: { page, keyword }, signal })).data,
  create: async (request: CreateNotification) =>
    (await axiosClient.post<{ recipientCount: number }>(staffPath, request)).data,
  remove: async (id: number) => {
    await axiosClient.delete(`${staffPath}/${id}`);
  },
};
