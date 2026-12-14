import React from 'react';
import { AdminLayout } from '../../components/AdminLayout';

interface AdminPlaceholderPageProps {
  title: string;
}

export const AdminPlaceholderPage: React.FC<AdminPlaceholderPageProps> = ({ title }) => {
  return (
    <AdminLayout title={title}>
      <section
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '8px',
          border: '1px solid #E5E7EB',
          padding: '32px 24px',
        }}
      >
        <h2
          style={{
            margin: '0 0 8px',
            fontFamily: 'var(--font-brand)',
            fontSize: '16px',
            fontWeight: 700,
            color: '#015D47',
          }}
        >
          {title}
        </h2>
        <p style={{ margin: 0, fontSize: '14px', color: 'var(--color-text-secondary)' }}>
          Phân hệ này đang được phát triển.
        </p>
      </section>
    </AdminLayout>
  );
};
