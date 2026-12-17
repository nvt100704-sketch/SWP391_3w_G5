import { useEffect,useState } from 'react';
import { Link,useNavigate,useSearchParams } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { accountStatusLabel, customerApi, customerError, CustomerPage, CustomerRole, CustomerSummary, filterStatuses } from '../../api/customerApi';
import { Avatar, Badge, PageNav, pageNumber } from './customerCommon';
import { StatusControl } from './CustomerStatusControl';
export const CustomerListPage = ({ role }: { role: CustomerRole }) => {
  const [params, setParams] = useSearchParams();
  const page = pageNumber(params.get('page'));
  const keyword = params.get('keyword') ?? '';
  const status = params.get('status') ?? '';
  const [draftKeyword,setDraftKeyword] = useState(keyword);
  const [draftStatus,setDraftStatus] = useState(status);
  const [result,setResult] = useState<{ key: string; data?: CustomerPage<CustomerSummary>; error?: string }>();
  const [retry,setRetry] = useState(0);
  const [success,setSuccess] = useState('');
  const navigate=useNavigate();
  const key = JSON.stringify([role,page,keyword,status,retry]);
  const current = result?.key === key ? result : undefined;
  useEffect(()=>{setDraftKeyword(keyword);setDraftStatus(status)},[keyword,status]);
  useEffect(()=>{
    const controller = new AbortController();
    customerApi.list(role,{page,keyword,status},controller.signal).then(data=>{
      if(controller.signal.aborted)return;
      const last = Math.max(0,data.totalPages-1);
      if(page>last){
        setParams(previous=>{const p=new URLSearchParams(previous);if(last)p.set('page',String(last));else p.delete('page');return p},{replace:true});
      } else setResult({key,data});
    }).catch(err=>{if(!controller.signal.aborted)setResult({key,error:customerError(err,'Không thể tải danh sách khách hàng.')})});
    return ()=>controller.abort();
  },[role,page,keyword,status,key,setParams]);
  const apply = (q:string,s:string) => {
    const next=new URLSearchParams();
    if(q.trim())next.set('keyword',q.trim());if(s)next.set('status',s);
    setSuccess('');setParams(next);setRetry(v=>v+1);
  };
  const data=current?.data;
  return <AdminLayout title="Quản lý khách hàng"><div className="cm-page">
    <header className="cm-heading"><div><h1>Danh sách khách hàng</h1>
      <p>{data ? `${data.totalElements} khách hàng${keyword||status?' phù hợp':''}` : ' '}</p></div>
    </header>
    {success && <Alert type="success" message={success}/>}
    <section className="cm-card cm-list" aria-busy={!current}>
      <form className="cm-toolbar" onSubmit={e=>{e.preventDefault();apply(draftKeyword,draftStatus)}}>
        <label className="cm-field cm-search">Tìm kiếm khách hàng
          <input className="bs-input" placeholder="Tên, mã KH, email hoặc SĐT đầy đủ" maxLength={150} value={draftKeyword} onChange={e=>setDraftKeyword(e.target.value)}/>
        </label>
        <label className="cm-field">Trạng thái
          <select className="bs-input" value={draftStatus} onChange={e=>setDraftStatus(e.target.value)}>
            <option value="">Tất cả trạng thái</option>{filterStatuses.map(s=><option key={s} value={s}>{accountStatusLabel(s)}</option>)}
          </select>
        </label>
        <Button type="submit">Tìm kiếm</Button>
      </form>
      {current?.error && <Alert type="error" message={current.error}/>}
      {!current && <p role="status">Đang tải danh sách khách hàng...</p>}
      {data && <>
        <div className="cm-table-wrap"><table className="cm-table"><thead><tr>
          <th scope="col">Mã KH</th><th scope="col">Họ và tên</th><th scope="col">Email</th>
          <th scope="col">Số điện thoại</th><th scope="col">Trạng thái</th>
        </tr></thead><tbody>{data.items.map(c=><tr key={c.customerId} className="cm-customer-row" onClick={()=>navigate({pathname:`/${role}/customers/${c.customerId}`,search:params.toString()})}>
          <td className="cm-customer-id">{c.customerCode}</td>
          <td><div className="cm-name-cell"><Avatar name={c.fullName} id={c.customerId}/><Link className="cm-name-link" to={{pathname:`/${role}/customers/${c.customerId}`,search:params.toString()}} onClick={e=>e.stopPropagation()}>{c.fullName}</Link></div></td>
          <td>{c.email||'—'}</td><td>{c.phone||'—'}</td><td>{role==='admin'?<StatusControl customer={c} onSaved={()=>{setSuccess('Đã cập nhật trạng thái tài khoản.');setRetry(v=>v+1)}}/>:<Badge status={c.status}/>}</td>
        </tr>)}</tbody></table></div>
        {!data.items.length && <div className="cm-empty">{keyword||status?'Không tìm thấy tài khoản khách hàng phù hợp.':'Chưa có tài khoản khách hàng.'}</div>}
        <PageNav page={data.page} totalPages={data.totalPages} total={data.totalElements} size={data.size} noun="khách hàng" onChange={p=>setParams(previous=>{
          const next=new URLSearchParams(previous);if(p)next.set('page',String(p));else next.delete('page');return next;
        })}/>
      </>}
    </section>
  </div></AdminLayout>;
};
