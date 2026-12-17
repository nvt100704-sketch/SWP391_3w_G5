import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ManagedOrderDetail, OrderManagementRole, orderManagementApi } from '../../api/orderManagementApi';
import { productManagementError } from '../../api/productManagementApi';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { OrderDetailSections } from '../../components/OrderDetailSections';
import { OrderStatusEditor } from '../../components/OrderStatusEditor';
import '../OrderPages.css';

export function StaffOrderDetailPage({ role }: { role: OrderManagementRole }) {
  const { id = '' } = useParams();
  return <AdminLayout title="Chi tiết đơn hàng"><OrderDetailPanel key={role + id} id={id} role={role}/></AdminLayout>;
}

function OrderDetailPanel({ id, role }: { id: string; role: OrderManagementRole }) {
  const { search } = useLocation();
  const [data, setData] = useState<ManagedOrderDetail>();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!/^[1-9][0-9]*$/.test(id)) { setError('Mã đơn hàng không hợp lệ.'); setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true); setError('');
    orderManagementApi.detail(role, id, controller.signal).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(err => {
      if (!controller.signal.aborted) { setData(undefined); setError(productManagementError(err, 'Không thể tải chi tiết đơn hàng.')); }
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [role, id, revision]);

  return <div className="order-management order-detail-shared">
    <div className="order-heading">
      <Link className="order-link" to={{ pathname: `/${role}/orders`, search }}>← Danh sách đơn hàng</Link>
      <Button variant="outline-neutral" size="sm" disabled={loading} onClick={() => setRevision(v => v+1)}>Làm mới</Button>
    </div>
    {error && <Alert type="error" message={error}/>}
    {success && <Alert type="success" message={success}/>}
    {loading ? <p role="status">Đang tải chi tiết đơn hàng...</p> : data && <>
      <OrderDetailSections detail={data.detail} internal={data} statusAction={
        <OrderStatusEditor role={role} order={data.detail.order} allowed={data.allowedStatuses}
          onSaved={result => { setData(result); setSuccess('Đã cập nhật trạng thái đơn hàng.'); }}/>
      } />
    </>}
  </div>;
}
