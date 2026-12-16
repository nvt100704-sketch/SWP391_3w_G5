import { Button } from './Button';

interface Props {
  label: string;
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}

export function NotificationPagination({ label, page, totalPages, onChange }: Props) {
  if (totalPages <= 1 && page === 0) return null;

  return <nav className="bs-management-pagination" aria-label={label}>
    <Button type="button" variant="outline-neutral" size="sm" disabled={page === 0}
      onClick={() => onChange(page - 1)}>Trước</Button>
    <span>Trang {page + 1} / {Math.max(1, totalPages)}</span>
    <Button type="button" variant="outline-neutral" size="sm" disabled={page + 1 >= totalPages}
      onClick={() => onChange(page + 1)}>Sau</Button>
  </nav>;
}
