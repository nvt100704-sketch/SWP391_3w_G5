import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary';
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  loading = false,
  disabled,
  className = '',
  style,
  ...props
}) => {
  const isPrimary = variant === 'primary';

  return (
    <button
      disabled={disabled || loading}
      className={`${isPrimary ? 'bs-btn-primary' : 'bs-btn-secondary'} ${className}`.trim()}
      style={{
        width: '100%',
        height: '44px',
        padding: '0 16px',
        fontFamily: 'var(--font-brand)',
        fontSize: '15px',
        lineHeight: '20px',
        fontWeight: 600,
        borderRadius: '6px',
        border: isPrimary ? 'none' : '1px solid var(--color-brand-teal)',
        backgroundColor: isPrimary ? 'var(--color-action-orange)' : 'var(--color-card-bg)',
        color: isPrimary ? '#FFFFFF' : 'var(--color-brand-teal)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: disabled || loading ? 'not-allowed' : 'pointer',
        opacity: disabled || loading ? 0.7 : 1,
        transition: 'background-color 120ms ease-out, opacity 120ms ease-out',
        ...style,
      }}
      {...props}
    >
      {loading ? 'Đang xử lý...' : children}
    </button>
  );
};
