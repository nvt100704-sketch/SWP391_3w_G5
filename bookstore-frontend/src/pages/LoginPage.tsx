import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { authApi } from '../api/authApi';
import { ApiErrorResponse } from '../api/axiosClient';
import { authStorage, AuthUser } from '../utils/authStorage';
import { Header } from '../components/Header';
import { FormInput } from '../components/FormInput';
import { Button } from '../components/Button';
import { Alert } from '../components/Alert';

type AccountTab = 'customer' | 'staff';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<AccountTab>('customer');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [emailError, setEmailError] = useState<string>('');
  const [passwordError, setPasswordError] = useState<string>('');
  const [serverError, setServerError] = useState<string>('');
  const [unverifiedEmail, setUnverifiedEmail] = useState<string>('');
  const [loggedInUser, setLoggedInUser] = useState<AuthUser | null>(() => authStorage.getUser());
  const [loading, setLoading] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');
    setUnverifiedEmail('');

    const trimmedEmail = email.trim();
    let hasError = false;

    if (!trimmedEmail) {
      setEmailError('Email không được để trống');
      hasError = true;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError('Email không đúng định dạng');
      hasError = true;
    }

    if (!password) {
      setPasswordError('Mật khẩu không được để trống');
      hasError = true;
    }

    if (hasError) return;

    setLoading(true);
    try {
      const response = await authApi.login({
        email: trimmedEmail,
        password,
      });

      const user: AuthUser = {
        userId: response.userId,
        email: response.email,
        fullName: response.fullName,
        role: response.role,
      };
      authStorage.saveSession(response.accessToken, user);
      setLoggedInUser(user);
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response) {
        const status = err.response.status;
        const data = err.response.data;
        if (data?.errors?.email) setEmailError(data.errors.email);
        if (data?.errors?.password) setPasswordError(data.errors.password);
        const msg = data?.message || 'Đăng nhập thất bại';
        setServerError(msg);
        if (status === 403 && msg.includes('xác thực email')) {
          setUnverifiedEmail(trimmedEmail);
        }
      } else {
        setServerError('Không thể kết nối đến máy chủ. Vui lòng thử lại.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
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
          <header>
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
              Đăng nhập
            </h1>
          </header>

          {loggedInUser ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <Alert
                type="success"
                message={`Đăng nhập thành công (${loggedInUser.role}): ${loggedInUser.email}`}
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  authStorage.clearSession();
                  setLoggedInUser(null);
                  setPassword('');
                }}
              >
                Đăng xuất
              </Button>
            </div>
          ) : (
            <>
              <div
                role="tablist"
                aria-label="Loại tài khoản"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  borderBottom: '1px solid var(--color-border-subtle)',
                }}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'customer'}
                  onClick={() => setActiveTab('customer')}
                  style={{
                    padding: '12px 0',
                    background: 'none',
                    border: 'none',
                    borderBottom:
                      activeTab === 'customer'
                        ? '2px solid var(--color-brand-teal)'
                        : '2px solid transparent',
                    marginBottom: '-1px',
                    fontFamily: 'var(--font-brand)',
                    fontSize: '13px',
                    fontWeight: 600,
                    color:
                      activeTab === 'customer'
                        ? 'var(--color-brand-teal)'
                        : 'var(--color-text-secondary)',
                    cursor: 'pointer',
                  }}
                >
                  Khách hàng
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'staff'}
                  onClick={() => setActiveTab('staff')}
                  style={{
                    padding: '12px 0',
                    background: 'none',
                    border: 'none',
                    borderBottom:
                      activeTab === 'staff'
                        ? '2px solid var(--color-brand-teal)'
                        : '2px solid transparent',
                    marginBottom: '-1px',
                    fontFamily: 'var(--font-brand)',
                    fontSize: '13px',
                    fontWeight: 600,
                    color:
                      activeTab === 'staff'
                        ? 'var(--color-brand-teal)'
                        : 'var(--color-text-secondary)',
                    cursor: 'pointer',
                  }}
                >
                  Nhân viên / Quản trị
                </button>
              </div>

              <form
                onSubmit={handleSubmit}
                noValidate
                style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
              >
                {serverError && <Alert type="error" message={serverError} />}

                {unverifiedEmail && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      navigate('/verify-email', { state: { email: unverifiedEmail } })
                    }
                  >
                    Đi tới xác thực OTP
                  </Button>
                )}

                <FormInput
                  label="Email"
                  name="email"
                  type="email"
                  inputMode="email"
                  placeholder={
                    activeTab === 'customer'
                      ? 'customer@bookstore.vn'
                      : 'staff@bookstore.vn'
                  }
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setEmailError('');
                    setServerError('');
                    setUnverifiedEmail('');
                  }}
                  error={emailError}
                  required
                />

                <FormInput
                  label="Mật khẩu"
                  name="password"
                  type="password"
                  placeholder="Nhập mật khẩu"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setPasswordError('');
                    setServerError('');
                  }}
                  error={passwordError}
                  required
                />

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <span
                    title="Tính năng sẽ được cập nhật ở UC-09"
                    style={{
                      fontFamily: 'var(--font-brand)',
                      fontSize: '13px',
                      fontWeight: 500,
                      color: 'var(--color-text-muted)',
                      cursor: 'not-allowed',
                    }}
                  >
                    Quên mật khẩu?
                  </span>
                </div>

                <Button type="submit" loading={loading}>
                  Đăng nhập
                </Button>
              </form>
            </>
          )}

          <footer
            style={{
              paddingTop: '12px',
              borderTop: '1px solid var(--color-border-subtle)',
              textAlign: 'center',
            }}
          >
            <p
              style={{
                margin: 0,
                fontSize: '13px',
                lineHeight: '18px',
                color: 'var(--color-text-secondary)',
              }}
            >
              Chưa có tài khoản?{' '}
              <Link
                to="/register"
                style={{
                  fontFamily: 'var(--font-brand)',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: 'var(--color-brand-teal)',
                  textDecoration: 'none',
                }}
              >
                Đăng ký ngay
              </Link>
            </p>
          </footer>
        </article>
      </main>
    </div>
  );
};
