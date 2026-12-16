import React from 'react';

type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline-brand'
  | 'outline-neutral'
  | 'outline-danger'
  | 'danger';

type ButtonSize = 'md' | 'sm';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  loading = false,
  disabled,
  className = '',
  style,
  ...props
}) => {
  const variantClass = `btn-${variant}`;
  const sizeClass = `btn-${size}`;
  const blockClass = fullWidth ? 'btn-block' : '';

  return (
    <button
      disabled={disabled || loading}
      className={`btn ${sizeClass} ${variantClass} ${blockClass} ${className}`.trim()}
      style={style}
      {...props}
    >
      {loading ? 'Đang xử lý...' : children}
    </button>
  );
};
