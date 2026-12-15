import React, {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {AdminLayout} from '../../components/AdminLayout';
import {listOrders, ManagedResult} from '../../api/managedOrderApi';
import {orderMoney,orderDate} from '../orderFormatting';
import './managedOrders.css';
export function AdminOrdersPage(){
 const [page,setPage]=useState(0), [data,setData]=useState<ManagedResult>(), [error,setError]=useState(''), [loading,setLoading]=useState(true);
 const [keyword,setKeyword]=useState(''),[query,setQuery]=useState(''),[status,setStatus]=useState('');
 useEffect(()=>{const c=new AbortController();setLoading(true);setError('');listOrders(page,c.signal,query,status).then(setData).catch(()=>{if(!c.signal.aborted)setError('Không thể tải đơn hàng.');}).finally(()=>{if(!c.signal.aborted)setLoading(false);});return()=>c.abort();},[page,query,status]);
 return <AdminLayout title="Quản lý đơn hàng"><section className="managed-orders"><h2>Danh sách đơn hàng</h2><form onSubmit={e=>{e.preventDefault();setPage(0);setQuery(keyword);}}><input aria-label="Tìm đơn hàng" placeholder="Mã đơn, tên, điện thoại" value={keyword} onChange={e=>setKeyword(e.target.value)}/><button>Tìm kiếm</button><select aria-label="Trạng thái" value={status} onChange={e=>{setPage(0);setStatus(e.target.value);}}><option value="">Tất cả trạng thái</option>{['PENDING_PAYMENT','PENDING_CONFIRMATION','CONFIRMED','SHIPPING','DELIVERED','CANCELED','PAYMENT_EXPIRED'].map(s=><option key={s}>{s}</option>)}</select></form>{error&&<p role="alert">{error}</p>}{loading?<p>Đang tải...</p>:!error&&<><div className="managed-table"><table><thead><tr><th>Mã đơn</th><th>Người nhận</th><th>Điện thoại</th><th>Trạng thái</th><th>Tổng tiền</th><th>Ngày tạo</th></tr></thead><tbody>{data?.items.map(o=><tr key={o.id}><td><Link to={`/admin/orders/${o.id}`}>#{o.id}</Link></td><td>{o.recipientName}</td><td>{o.recipientPhone}</td><td>{o.status}</td><td>{orderMoney(o.totalAmount)}</td><td>{orderDate(o.createdAt)}</td></tr>)}</tbody></table></div>{!data?.items.length&&<p>Không có đơn hàng.</p>}<button disabled={page===0} onClick={()=>setPage(p=>p-1)}>Trước</button> <span>Trang {page+1}/{Math.max(1,data?.totalPages??1)}</span> <button disabled={page+1>=(data?.totalPages??0)} onClick={()=>setPage(p=>p+1)}>Sau</button></>}</section></AdminLayout>;
}
