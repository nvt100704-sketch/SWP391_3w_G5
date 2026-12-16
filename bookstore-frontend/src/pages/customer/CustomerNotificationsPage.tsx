import { useEffect, useRef, useState } from 'react';
import { InboxNotification, notificationApi, NotificationPage } from '../../api/notificationApi';
import { productManagementError } from '../../api/productManagementApi';
import { Alert } from '../../components/Alert';
import { NotificationPagination } from '../../components/NotificationPagination';
import { authStorage } from '../../utils/authStorage';
import { orderDate } from '../orderFormatting';
import '../NotificationPages.css';

export function CustomerNotificationsPage() {
  const [page, setPage] = useState(0);
  const [data, setData] = useState<NotificationPage<InboxNotification>>();
  const [error, setError] = useState('');
  const viewedUnreadIds = useRef(new Set<number>());

  useEffect(() => {
    data?.items.forEach((item) => {
      if (!item.read) viewedUnreadIds.current.add(item.notificationId);
    });
  }, [data]);

  useEffect(() => {
    const token = authStorage.getToken();
    const markViewed = () => {
      if (!token || authStorage.getToken() !== token || viewedUnreadIds.current.size === 0) return;
      const ids = [...viewedUnreadIds.current];
      viewedUnreadIds.current.clear();
      void notificationApi.markRead(ids);
    };
    window.addEventListener('pagehide', markViewed);
    return () => {
      window.removeEventListener('pagehide', markViewed);
      markViewed();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    notificationApi.inbox(page, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      if (page > 0 && page >= result.totalPages) {
        setPage(Math.max(0, result.totalPages - 1));
      } else {
        setData(result);
      }
    }).catch((err) => {
      if (!controller.signal.aborted) setError(productManagementError(err, 'Không thể tải thông báo.'));
    });
    return () => controller.abort();
  }, [page]);

  return <section className="notification-inbox" aria-labelledby="notification-inbox-title">
    <h1 id="notification-inbox-title">Thông báo</h1>
    {error && <Alert type="error" message={error} />}
    {!error && !data && <p role="status">Đang tải thông báo...</p>}
    {data && <>
      {data.items.length === 0 ? <div className="bs-management-card"><p>Bạn chưa có thông báo.</p></div> :
        <ul className="notification-inbox-list">
          {data.items.map((item) => <li className="bs-management-card notification-inbox-item" key={item.notificationId}>
            <div className="bs-management-heading">
              <h2>{item.title}</h2>
              <time className="notification-meta" dateTime={item.createdAt}>{orderDate(item.createdAt)}</time>
            </div>
            <p className="notification-message">{item.message}</p>
          </li>)}
        </ul>}
      <NotificationPagination label="Phân trang thông báo" page={data.page} totalPages={data.totalPages} onChange={(nextPage) => {
        setError('');
        setData(undefined);
        setPage(nextPage);
      }} />
    </>}
  </section>;
}
