import React from 'react';

interface AlertProps {
  type: 'success' | 'error';
  message: string;
}

export const Alert: React.FC<AlertProps> = ({ type, message }) => {
  const isSuccess = type === 'success';

  return (
    <div
      role="alert"
      style={{
        padding: '12px 14px',
        borderRadius: '6px',
        fontSize: '13px',
        lineHeight: '18px',
        backgroundColor: isSuccess ? 'var(--color-success-bg)' : 'var(--color-error-bg)',
        color: isSuccess ? 'var(--color-success-text)' : 'var(--color-error-text)',
        border: `1px solid ${isSuccess ? 'var(--color-success-border)' : 'var(--color-error-border)'}`,
      }}
    >
      {message}
    </div>
  );
};
