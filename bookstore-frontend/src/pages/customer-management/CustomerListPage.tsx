import { useEffect,useState } from 'react';
import { Link,useNavigate,useSearchParams } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { customerApi, customerError, CustomerPage, CustomerRole, CustomerSummary } from '../../api/customerApi';
import { Avatar, Badge, PageNav, pageNumber } from './customerCommon';
export const CustomerListPage = ({ role }: { role: CustomerRole }) => {
  const [params, setParams] = useSearchParams();
  const page = pageNumber(params.get('page'));
  const [result,setResult] = useState<{ key: string; data?: CustomerPage<CustomerSummary>; error?: string }>();
  const navigate=useNavigate();
  const key = JSON.stringify([role,page]);
  const current = result?.key === key ? result : undefined;
  useEffect(()=>{
    const controller = new AbortController();
    customerApi.list(role,{page},controller.signal).then(data=>{
      if(controller.signal.aborted)return;
      const last = Math.max(0,data.totalPages-1);
      if(page>last){
        setParams(previous=>{const p=new URLSearchParams(previous);if(last)p.set('page',String(last));else p.delete('page');return p},{replace:true});
      } else setResult({key,data});
    }).catch(err=>{if(!controller.signal.aborted)setResult({key,error:customerError(err,'Không thể tải danh sách khách hàng.')})});
    return ()=>controller.abort();
  },[role,page,key,setParams]);
  const data=current?.data;
  return <AdminLayout title="Quản lý khách hàng"><div className="cm-page">
    <header className="cm-heading"><div><h1>Danh sách khách hàng</h1>
      <p>{data ? `${data.totalElements} khách hàng` : ' '}</p></div>
    </header>
    <section className="cm-card cm-list" aria-busy={!current}>
      {current?.error && <Alert type="error" message={current.error}/>}
      {!current && <p role="status">Đang tải danh sách khách hàng...</p>}
      {data && <>
        <div className="cm-table-wrap"><table className="cm-table"><thead><tr>
          <th scope="col">Mã KH</th><th scope="col">Họ và tên</th><th scope="col">Email</th>
          <th scope="col">Số điện thoại</th><th scope="col">Trạng thái</th>
        </tr></thead><tbody>{data.items.map(c=><tr key={c.customerId} className="cm-customer-row" onClick={()=>navigate({pathname:`/${role}/customers/${c.customerId}`,search:params.toString()})}>
          <td className="cm-customer-id">#{c.customerId}</td>
          <td><div className="cm-name-cell"><Avatar name={c.fullName} id={c.customerId}/><Link className="cm-name-link" to={{pathname:`/${role}/customers/${c.customerId}`,search:params.toString()}} onClick={e=>e.stopPropagation()}>{c.fullName}</Link></div></td>
          <td>{c.email||'—'}</td><td>{c.phone||'—'}</td><td><Badge status={c.status}/></td>
        </tr>)}</tbody></table></div>
        {!data.items.length && <div className="cm-empty">Chưa có tài khoản khách hàng.</div>}
        <PageNav page={data.page} totalPages={data.totalPages} total={data.totalElements} size={data.size} noun="khách hàng" onChange={p=>setParams(previous=>{
          const next=new URLSearchParams(previous);if(p)next.set('page',String(p));else next.delete('page');return next;
        })}/>
      </>}
    </section>
  </div></AdminLayout>;
};
