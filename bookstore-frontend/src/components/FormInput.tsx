import React, { useState } from 'react';

interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  name: string;
  error?: string;
}

export const FormInput: React.FC<FormInputProps> = ({
  label,
  name,
  error,
  required,
  type = 'text',
  ...props
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const resolvedType = isPassword && showPassword ? 'text' : type;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '100%' }}>
      <label
        htmlFor={name}
        style={{
          fontFamily: 'var(--font-brand)',
          fontSize: '13px',
          lineHeight: '18px',
          fontWeight: 600,
          color: 'var(--color-text-primary)',
        }}
      >
        {label}
      </label>

      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <input
          id={name}
          name={name}
          type={resolvedType}
          required={required}
          aria-invalid={Boolean(error)}
          className={`bs-input ${error ? 'bs-input--error' : ''}`}
          style={isPassword ? { paddingRight: '64px' } : undefined}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            style={{
              position: 'absolute',
              right: '12px',
              background: 'none',
              border: 'none',
              padding: 0,
              fontFamily: 'var(--font-brand)',
              fontSize: '13px',
              lineHeight: '18px',
              fontWeight: 600,
              color: 'var(--color-brand-teal)',
              cursor: 'pointer',
            }}
          >
            {showPassword ? 'Ẩn' : 'Hiện'}
          </button>
        )}
      </div>

      {error && (
        <p
          role="alert"
          style={{
            margin: 0,
            fontSize: '12px',
            lineHeight: '16px',
            color: 'var(--color-error-text)',
          }}
        >
          {error}
        </p>
      )}
    </div>
  );
};
