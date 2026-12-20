import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { Alert } from '../../components/Alert';
import { accountStatusLabel, customerApi, customerError, CustomerDetail, CustomerSummary, EditableStatus, editableStatuses } from '../../api/customerApi';
import { Badge } from './customerCommon';

export function StatusControl({customer,orderPage=0,onSaved}:{
  customer:CustomerSummary;orderPage?:number;onSaved:(customer:CustomerDetail)=>void;
}){
  const [target,setTarget]=useState<EditableStatus|null>(null);
  return <div className="cm-status-choices" role="group" aria-label={`Trạng thái ${customer.fullName}`} onClick={e=>e.stopPropagation()}>
    {editableStatuses.map(s=><button key={s} type="button" className="cm-status-option" data-status={s} aria-pressed={s===customer.status}
      disabled={s===customer.status} onClick={()=>setTarget(s)}>{accountStatusLabel(s)}</button>)}
    {target&&<StatusDialog customer={customer} target={target} orderPage={orderPage} onClose={()=>setTarget(null)}
      onSaved={data=>{setTarget(null);onSaved(data)}}/>}
  </div>;
}
function StatusDialog({customer,target,orderPage,onClose,onSaved}:{
  customer:CustomerSummary;target:EditableStatus;orderPage:number;onClose:()=>void;onSaved:(customer:CustomerDetail)=>void;
}){
  const [reason,setReason]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const inFlight=useRef(false);
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=dialog.current;if(el&&!el.open)el.showModal();return()=>el?.close()},[]);
  const close=()=>{if(!inFlight.current)onClose()};
  return <dialog ref={dialog} className="cm-dialog" aria-labelledby="cm-dialog-title" onCancel={event=>{event.preventDefault();close()}}>
    <form onSubmit={async event=>{
      event.preventDefault();if(!reason.trim()||inFlight.current)return;
      inFlight.current=true;setBusy(true);setError('');
      try {onSaved(await customerApi.update(String(customer.customerId),orderPage,customer.status,target,reason.trim()));}
      catch(err){setError(customerError(err,'Không thể cập nhật trạng thái.'))}
      finally{inFlight.current=false;setBusy(false)}
    }}>
      <div className="cm-dialog-heading"><div><h2 id="cm-dialog-title">{target==='LOCKED'?'Xác nhận khóa tài khoản':'Xác nhận mở khóa tài khoản'}</h2><p>{customer.fullName} · {customer.customerCode}</p></div><button className="cm-close" type="button" onClick={close} disabled={busy} aria-label="Đóng">×</button></div>
      <div className="cm-dialog-body">
        {error&&<Alert type="error" message={error}/>}
        <div className="cm-field">Thay đổi trạng thái<div><Badge status={customer.status}/> → <Badge status={target}/></div></div>
        <label className="cm-field">Lý do {target==='LOCKED'?'khóa':'mở khóa'} (bắt buộc)
          <textarea className="bs-input cm-reason" rows={4} maxLength={500} required disabled={busy} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Nhập lý do thay đổi trạng thái..."/>
          <small>{reason.length}/500 ký tự</small>
        </label>
        <div className={`cm-warning${target==='ACTIVE'?' cm-warning-active':''}`}>
          <strong>{target==='ACTIVE'?'Khách hàng có thể đăng nhập lại.':'Khách hàng không thể đăng nhập hoặc sử dụng phiên cũ.'}</strong>
          <p>{target==='ACTIVE'?'Các phiên đã bị thu hồi không được khôi phục.':'Tài khoản bị khóa cho đến khi Admin mở khóa.'}</p>
        </div>
      </div>
      <div className="cm-dialog-actions"><Button variant="outline-neutral" type="button" onClick={close} disabled={busy}>Hủy</Button>
        <Button variant={target==='ACTIVE'?'primary':'danger'} type="submit" disabled={!reason.trim()} loading={busy}>Xác nhận</Button></div>
    </form>
  </dialog>;
}
