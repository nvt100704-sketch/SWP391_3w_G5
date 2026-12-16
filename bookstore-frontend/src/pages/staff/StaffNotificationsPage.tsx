import { useEffect, useState } from 'react';
import { notificationApi, NotificationPage, StaffNotification } from '../../api/notificationApi';
import { productManagementError } from '../../api/productManagementApi';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { NotificationForm } from '../../components/NotificationForm';
import { NotificationPagination } from '../../components/NotificationPagination';
import { orderDate } from '../orderFormatting';
import '../NotificationPages.css';

export function StaffNotificationsPage() {
  const [page, setPage] = useState(0);
  const [data, setData] = useState<NotificationPage<StaffNotification>>();
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [deleting, setDeleting] = useState<number>();

  useEffect(() => {
    const controller = new AbortController();
    notificationApi.list(page, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      if (page > 0 && page >= result.totalPages) {
        setPage(Math.max(0, result.totalPages - 1));
      } else {
        setData(result);
      }
    }).catch((err) => {
      if (!controller.signal.aborted) setError(productManagementError(err, 'Không thể tải danh sách thông báo.'));
    });
    return () => controller.abort();
  }, [page, revision]);

  function reload(nextPage: number) {
    setData(undefined);
    setError('');
    setPage(nextPage);
    setRevision((current) => current + 1);
  }

  async function remove(item: StaffNotification) {
    if (deleting !== undefined || !window.confirm(`Xóa thông báo này khỏi hộp thư của ${item.recipient.email}?`)) return;
    setError('');
    setSuccess('');
    setDeleting(item.notificationId);
    try {
      await notificationApi.remove(item.notificationId);
      setSuccess(`Đã xóa thông báo của người nhận ${item.recipient.email}.`);
      reload(page);
    } catch (err) {
      setError(productManagementError(err, 'Không thể xóa thông báo.'));
    } finally {
      setDeleting(undefined);
    }
  }

  return <AdminLayout title="Thông báo khách hàng">
    <div className="bs-management bs-management-content">
      {showForm && <NotificationForm onClose={() => setShowForm(false)} onSent={(count) => {
        setShowForm(false);
        setSuccess(`Đã gửi thông báo cho ${count} khách hàng.`);
        reload(0);
      }} />}
      <section className="bs-management-card" aria-labelledby="notification-list-title">
        <div className="bs-management-heading">
          <h2 id="notification-list-title">Danh sách thông báo</h2>
          {!showForm && <Button type="button" onClick={() => { setSuccess(''); setShowForm(true); }}>Tạo thông báo</Button>}
        </div>
        {success && <Alert type="success" message={success} />}
        {error && <Alert type="error" message={error} />}
        {!error && !data && <p role="status">Đang tải thông báo...</p>}
        {data && <>
          {data.items.length === 0 ? <p>Chưa có thông báo đã gửi.</p> :
            <div className="bs-management-table notification-table">
              <table>
                <thead><tr><th scope="col">Thông báo</th><th scope="col">Người nhận</th><th scope="col">Người gửi</th>
                  <th scope="col">Thời gian gửi</th><th scope="col">Thao tác</th></tr></thead>
                <tbody>{data.items.map((item) => <tr key={item.notificationId}>
                  <td><strong>{item.title}</strong><p className="notification-message">{item.message}</p></td>
                  <td>{item.recipient.fullName}<small>{item.recipient.email}</small></td>
                  <td>{item.creatorEmail}</td>
                  <td><time dateTime={item.createdAt}>{orderDate(item.createdAt)}</time></td>
                  <td><Button type="button" size="sm" variant="outline-danger" disabled={deleting !== undefined}
                    loading={deleting === item.notificationId} onClick={() => void remove(item)}
                    aria-label={`Xóa thông báo ${item.title} của ${item.recipient.email}`}>Xóa</Button></td>
                </tr>)}</tbody>
              </table>
            </div>}
          <NotificationPagination label="Phân trang thông báo" page={data.page} totalPages={data.totalPages} onChange={reload} />
        </>}
      </section>
    </div>
  </AdminLayout>;
}
