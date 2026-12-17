import { Button } from '../../components/Button';
import { accountStatusLabel } from '../../api/customerApi';
import './customerManagement.css';
export const pageNumber = (value: string | null) => {
  const number = Number(value ?? '0');
  return Number.isSafeInteger(number) && number >= 0 && number <= 214748364 ? number : 0;
};
export const dateLabel = (value: string | null) => value ? new Date(value).toLocaleString('vi-VN') : '—';
const initials = (name: string) => name.trim().split(/\s+/).slice(-2).map(n => n.charAt(0).toUpperCase()).join('') || '?';
export const Avatar = ({ name, large = false, id }: { name: string; large?: boolean; id: number }) =>
  <span aria-hidden="true" className={`cm-avatar cm-avatar-${id % 4}${large ? ' cm-avatar-large' : ''}`}>{initials(name)}</span>;
export const Badge = ({ status, label }: { status: string; label?: string }) =>
  <span className="cm-badge" data-status={status}>{label ?? accountStatusLabel(status)}</span>;
export const PageNav = ({ page, totalPages, total, size, noun, onChange }: {
  page: number; totalPages: number; total: number; size: number; noun: string; onChange: (p: number) => void;
}) => <nav className="cm-pagination" aria-label={`Phân trang ${noun}`}>
  <span>{total ? `Hiển thị ${page * size + 1}–${Math.min((page+1)*size,total)} trong ${total} ${noun}` : `0 ${noun}`}</span>
  <div className="cm-page-buttons"><Button variant="outline-neutral" size="sm" disabled={page===0} onClick={()=>onChange(page-1)}>Trước</Button>
    <span className="cm-page-number" aria-current="page">{page+1} / {Math.max(1,totalPages)}</span>
    <Button variant="outline-neutral" size="sm" disabled={page+1>=totalPages} onClick={()=>onChange(page+1)}>Sau</Button></div>
</nav>;
