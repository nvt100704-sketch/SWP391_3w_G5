import { FormEvent, useEffect, useState } from 'react';
import { notificationApi, NotificationPage, NotificationRecipient } from '../api/notificationApi';
import { productManagementError } from '../api/productManagementApi';
import { Alert } from './Alert';
import { Button } from './Button';
import { NotificationPagination } from './NotificationPagination';

interface Props {
  onSent: (count: number) => void;
  onClose: () => void;
}

export function NotificationForm({ onSent, onClose }: Props) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [allCustomers, setAllCustomers] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(0);
  const [recipients, setRecipients] = useState<NotificationPage<NotificationRecipient>>();
  const [recipientError, setRecipientError] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (allCustomers) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const result = await notificationApi.recipients(page, keyword.trim(), controller.signal);
        if (!controller.signal.aborted) setRecipients(result);
      } catch (err) {
        if (!controller.signal.aborted) setRecipientError(productManagementError(err, 'Không thể tải danh sách khách hàng.'));
      }
    }, keyword ? 250 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [allCustomers, keyword, page]);

  function changePage(nextPage: number) {
    setRecipients(undefined);
    setRecipientError('');
    setPage(nextPage);
  }

  function toggleRecipient(id: number, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || !title.trim() || !message.trim() || (!allCustomers && selected.size === 0)) return;
    if (allCustomers && !window.confirm('Gửi thông báo này cho toàn bộ khách hàng đang hoạt động?')) return;

    setSending(true);
    setError('');
    try {
      const result = await notificationApi.create({
        title: title.trim(), message: message.trim(), allCustomers,
        recipientIds: allCustomers ? [] : [...selected],
      });
      onSent(result.recipientCount);
    } catch (err) {
      setError(productManagementError(err, 'Không thể gửi thông báo.'));
    } finally {
      setSending(false);
    }
  }

  return <section className="bs-management-card" aria-labelledby="notification-form-title">
    <h2 id="notification-form-title">Tạo thông báo</h2>
    {error && <Alert type="error" message={error} />}
    <form onSubmit={submit}>
      <fieldset className="bs-management-fields" disabled={sending}>
        <label className="bs-management-field bs-management-wide">
          Tiêu đề
          <input className="bs-input" required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <label className="bs-management-field bs-management-wide">
          Nội dung
          <textarea className="bs-input" required rows={4} value={message} onChange={(event) => setMessage(event.target.value)} />
        </label>
        <fieldset className="notification-recipients bs-management-wide">
          <legend>Người nhận</legend>
          <div className="bs-management-actions">
            <label className="notification-choice">
              <input type="radio" name="recipient-scope" checked={!allCustomers} onChange={() => setAllCustomers(false)} />
              Chọn khách hàng
            </label>
            <label className="notification-choice">
              <input type="radio" name="recipient-scope" checked={allCustomers} onChange={() => setAllCustomers(true)} />
              Toàn bộ khách hàng đang hoạt động
            </label>
          </div>
          {allCustomers ? <p className="notification-meta">Gửi đến mọi khách hàng đang hoạt động trên hệ thống.</p> : <>
            <label className="bs-management-field">
              Tìm khách hàng
              <input type="search" className="bs-input" value={keyword} maxLength={254} placeholder="Nhập tên hoặc email"
                onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }}
                onChange={(event) => { setKeyword(event.target.value); changePage(0); }} />
            </label>
            <div className="bs-management-actions">
              <span role="status">Đã chọn {selected.size} khách hàng</span>
              {selected.size > 0 && <Button type="button" size="sm" variant="outline-neutral"
                onClick={() => setSelected(new Set())}>Bỏ chọn tất cả</Button>}
            </div>
            {recipientError && <Alert type="error" message={recipientError} />}
            {!recipientError && !recipients && <p role="status">Đang tải khách hàng...</p>}
            {recipients && <>
              {recipients.items.length === 0 ? <p>Không tìm thấy khách hàng đang hoạt động.</p> :
                <ul className="notification-recipient-list">
                  {recipients.items.map((customer) => <li key={customer.customerId}>
                    <label className="notification-choice">
                      <input type="checkbox" checked={selected.has(customer.customerId)}
                        onChange={(event) => toggleRecipient(customer.customerId, event.target.checked)} />
                      <span><strong>{customer.fullName}</strong><small>{customer.email}</small></span>
                    </label>
                  </li>)}
                </ul>}
              <NotificationPagination label="Phân trang khách hàng" page={recipients.page} totalPages={recipients.totalPages}
                onChange={changePage} />
            </>}
          </>}
        </fieldset>
        <div className="bs-management-actions bs-management-wide">
          <Button type="submit" loading={sending} disabled={!title.trim() || !message.trim() || (!allCustomers && selected.size === 0)}>
            Gửi thông báo
          </Button>
          <Button type="button" variant="outline-neutral" onClick={onClose}>Hủy</Button>
        </div>
      </fieldset>
    </form>
  </section>;
}
