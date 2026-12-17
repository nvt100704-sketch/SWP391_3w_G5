import { useEffect,useState } from 'react';
import { Link,useParams,useSearchParams } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { customerApi, customerError, CustomerDetail, CustomerRole } from '../../api/customerApi';
import { orderDate, orderMoney, orderStatusLabels } from '../orderFormatting';
import { Avatar, Badge, PageNav, pageNumber, dateLabel } from './customerCommon';
import { StatusControl } from './CustomerStatusControl';
export const CustomerDetailPage = ({role}:{role:CustomerRole}) => {
  const { id='' }=useParams();
  return <AdminLayout title="Chi tiết khách hàng"><DetailPanel key={role+':'+id} id={id} role={role}/></AdminLayout>;
};
function DetailPanel({role,id}:{role:CustomerRole;id:string}) {
  const [params,setParams]=useSearchParams();
  const orderPage=pageNumber(params.get('orderPage'));
  const [result,setResult]=useState<{key:string;data?:CustomerDetail;error?:string}>();
  const [success,setSuccess]=useState('');
  const key=JSON.stringify([role,id,orderPage]);
  const current=result?.key===key?result:undefined;
  useEffect(()=>{
    if(!/^[1-9][0-9]*$/.test(id)){setResult({key,error:'Mã khách hàng không hợp lệ.'});return;}
    const controller=new AbortController();
    customerApi.detail(role,id,orderPage,controller.signal).then(data=>{
      if(controller.signal.aborted)return;
      const last=Math.max(0,data.orders.totalPages-1);
      if(orderPage>last){setParams(previous=>{const next=new URLSearchParams(previous);if(last)next.set('orderPage',String(last));else next.delete('orderPage');return next},{replace:true});}
      else setResult({key,data});
    }).catch(err=>{if(!controller.signal.aborted)setResult({key,error:customerError(err,'Không thể tải chi tiết khách hàng.')})});
    return ()=>controller.abort();
  },[role,id,orderPage,key,setParams]);
  const c=current?.data;
  const back=new URLSearchParams(params);back.delete('orderPage');
  return <div className="cm-page cm-detail">
    <div className="cm-back"><Link className="cm-link" to={{pathname:`/${role}/customers`,search:back.toString()}}>← Danh sách khách hàng</Link>
    </div>
    {success&&<Alert type="success" message={success}/>}
    {current?.error&&<Alert type="error" message={current.error}/>}
    {!current&&<p role="status">Đang tải chi tiết khách hàng...</p>}
    {c&&<>
      <section className="cm-card cm-profile"><div className="cm-profile-name"><Avatar name={c.fullName} id={c.customerId} large/>
        <div><h1>{c.fullName}</h1><p>Mã khách hàng {c.customerCode}</p></div></div>
        {role==='admin'?<StatusControl customer={c} orderPage={orderPage} onSaved={data=>{setResult({key,data});setSuccess('Đã cập nhật trạng thái tài khoản thành công.')}}/>:<Badge status={c.status}/>}
      </section>
      <div className="cm-info-grid">
        <section className="cm-card"><h2>Thông tin cá nhân</h2><dl className="cm-personal">
          <div><dt>Họ và tên</dt><dd>{c.fullName}</dd></div><div><dt>Email</dt><dd>{c.email||'Chưa cập nhật'}</dd></div>
          <div><dt>Số điện thoại</dt><dd>{c.phone||'Chưa cập nhật'}</dd></div>
          <div><dt>Địa chỉ</dt><dd>{c.hasAddress?'Đã cung cấp (ẩn chi tiết)':'Chưa cập nhật'}</dd></div>
        </dl></section>
        <section className="cm-card"><h2>Thông tin tài khoản</h2><dl className="cm-account">
          <div><dt>Trạng thái tài khoản</dt><dd><Badge status={c.status}/></dd></div>
          <div><dt>Ngày tạo tài khoản</dt><dd>{dateLabel(c.createdAt)}</dd></div>
        </dl></section>
      </div>
      {role==='admin'&&c.statusHistory.length>0&&<section className="cm-card"><h2>Lịch sử thay đổi trạng thái</h2><p className="cm-muted">10 thay đổi gần nhất</p><div className="cm-audit">{c.statusHistory.map(h=><article key={h.changeId}><div><Badge status={h.previousStatus}/> → <Badge status={h.status}/></div><p>{h.reason}</p><small>Admin #{h.adminId} · {dateLabel(h.changedAt)}</small></article>)}</div></section>}
      <section className="cm-card"><div className="cm-history-heading"><h2>Lịch sử đơn hàng</h2><span>{c.orders.totalElements} đơn hàng</span></div>
        <div className="cm-table-wrap"><table className="cm-table cm-orders-table"><thead><tr>
          <th scope="col">Mã đơn</th><th scope="col">Ngày đặt</th><th scope="col">Thanh toán</th><th scope="col">Tổng tiền</th><th scope="col">Trạng thái</th>
        </tr></thead><tbody>{c.orders.items.map(o=><tr key={o.orderId}>
          <td><Link className="cm-link" to={`/${role}/orders/${o.orderId}`}>{o.orderCode}</Link></td><td>{orderDate(o.createdAt)}</td><td>{o.paymentMethod==='VNPAY'?'VNPay':'COD'}</td>
          <td><strong>{orderMoney(o.totalAmount)}</strong></td><td><Badge status={o.status} label={orderStatusLabels[o.status]}/></td>
        </tr>)}</tbody></table></div>
        {!c.orders.items.length&&<div className="cm-empty">Khách hàng chưa có đơn hàng.</div>}
        <PageNav page={c.orders.page} totalPages={c.orders.totalPages} total={c.orders.totalElements} size={c.orders.size} noun="đơn hàng" onChange={p=>setParams(previous=>{
          const next=new URLSearchParams(previous);if(p)next.set('orderPage',String(p));else next.delete('orderPage');return next;
        })}/>
      </section>
    </>}
  </div>;
}
