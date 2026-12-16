import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { authApi } from '../api/authApi';
import { ApiErrorResponse } from '../api/axiosClient';
import { Header } from '../components/Header';
import { FormInput } from '../components/FormInput';
import { Button } from '../components/Button';
import { Alert } from '../components/Alert';

interface LocationState {
  email?: string;
}

export const ForgotPasswordPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const initialEmail = (location.state as LocationState | null)?.email || '';
  const [email, setEmail] = useState<string>(initialEmail);
  const [emailError, setEmailError] = useState<string>('');
  const [serverError, setServerError] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setEmailError('Email không được để trống');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError('Email không đúng định dạng');
      return;
    }

    setLoading(true);
    try {
      const response = await authApi.forgotPassword({ email: trimmedEmail });
      navigate('/reset-password', { state: { email: response.email } });
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data) {
        const data = err.response.data;
        if (data.errors?.email) setEmailError(data.errors.email);
        setServerError(data.message || 'Không thể gửi mã xác thực');
      } else {
        setServerError('Không thể kết nối đến máy chủ. Vui lòng thử lại.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: '#F0F0F0' }}>
      <Header />

      <main
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '32px 16px',
        }}
      >
        <article
          style={{
            width: '100%',
            maxWidth: '440px',
            backgroundColor: 'var(--color-card-bg)',
            border: '1px solid var(--color-border-subtle)',
            borderRadius: '8px',
            padding: '32px',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
          }}
        >
          <header style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <h1
              style={{
                margin: 0,
                fontFamily: 'var(--font-brand)',
                fontSize: '24px',
                lineHeight: '32px',
                letterSpacing: '-0.3px',
                fontWeight: 700,
                color: 'var(--color-brand-teal)',
              }}
            >
              Quên mật khẩu
            </h1>
            <p
              style={{
                margin: 0,
                fontSize: '14px',
                lineHeight: '20px',
                color: 'var(--color-text-secondary)',
              }}
            >
              Nhập email tài khoản để nhận mã OTP đặt lại mật khẩu.
            </p>
          </header>

          <form
            onSubmit={handleSubmit}
            noValidate
            style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
          >
            {serverError && <Alert type="error" message={serverError} />}

            <FormInput
              label="Email"
              name="email"
              type="email"
              inputMode="email"
              placeholder="nguyenvana@gmail.com"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setEmailError('');
                setServerError('');
              }}
              error={emailError}
              required
            />

            <Button type="submit" fullWidth loading={loading}>
              Gửi mã xác thực
            </Button>
          </form>

          <footer
            style={{
              paddingTop: '12px',
              borderTop: '1px solid var(--color-border-subtle)',
              textAlign: 'center',
            }}
          >
            <Link
              to="/login"
              style={{
                fontFamily: 'var(--font-brand)',
                fontSize: '13px',
                fontWeight: 600,
                color: 'var(--color-brand-teal)',
                textDecoration: 'none',
              }}
            >
              Quay lại đăng nhập
            </Link>
          </footer>
        </article>
      </main>
    </div>
  );
};
