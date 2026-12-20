import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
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

export const ResetPasswordPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialEmail =
    (location.state as LocationState | null)?.email ||
    searchParams.get('email') ||
    '';

  const [email, setEmail] = useState<string>(initialEmail);
  const [otp, setOtp] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');

  const [emailError, setEmailError] = useState<string>('');
  const [otpError, setOtpError] = useState<string>('');
  const [passwordError, setPasswordError] = useState<string>('');
  const [confirmError, setConfirmError] = useState<string>('');
  const [serverError, setServerError] = useState<string>('');
  const [infoMessage, setInfoMessage] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [resending, setResending] = useState<boolean>(false);
  const [cooldown, setCooldown] = useState<number>(initialEmail ? 60 : 0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    if (!successMessage) return;
    const timer = window.setTimeout(() => {
      navigate('/login');
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [successMessage, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');
    setInfoMessage('');

    const trimmedEmail = email.trim();
    let hasError = false;

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError('Email không đúng định dạng');
      hasError = true;
    }
    if (!/^\d{6}$/.test(otp)) {
      setOtpError('Mã OTP phải gồm đúng 6 chữ số');
      hasError = true;
    }
    if (!newPassword) {
      setPasswordError('Mật khẩu mới không được để trống');
      hasError = true;
    } else if (newPassword.length < 6 || newPassword.length > 100) {
      setPasswordError('Mật khẩu phải từ 6 đến 100 ký tự');
      hasError = true;
    }
    if (!confirmPassword) {
      setConfirmError('Xác nhận mật khẩu không được để trống');
      hasError = true;
    } else if (confirmPassword !== newPassword) {
      setConfirmError('Mật khẩu xác nhận không khớp');
      hasError = true;
    }

    if (hasError) return;

    setLoading(true);
    try {
      const response = await authApi.resetPassword({
        email: trimmedEmail,
        otp,
        newPassword,
        confirmPassword,
      });
      setSuccessMessage(response.message || 'Đặt lại mật khẩu thành công');
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data) {
        const data = err.response.data;
        if (data.errors?.email) setEmailError(data.errors.email);
        if (data.errors?.otp) setOtpError(data.errors.otp);
        if (data.errors?.newPassword) setPasswordError(data.errors.newPassword);
        if (data.errors?.confirmPassword) setConfirmError(data.errors.confirmPassword);
        setServerError(data.message || 'Đặt lại mật khẩu thất bại');
      } else {
        setServerError('Không thể kết nối đến máy chủ. Vui lòng thử lại.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setServerError('');
    setInfoMessage('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError('Vui lòng nhập email hợp lệ để gửi lại mã OTP');
      return;
    }

    setResending(true);
    try {
      const response = await authApi.forgotPassword({ email: trimmedEmail });
      setInfoMessage(response.message);
      setCooldown(60);
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data) {
        setServerError(err.response.data.message || 'Không thể gửi lại mã OTP');
      } else {
        setServerError('Không thể kết nối đến máy chủ. Vui lòng thử lại.');
      }
    } finally {
      setResending(false);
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
              Đặt lại mật khẩu
            </h1>
            {initialEmail && (
              <p
                style={{
                  margin: 0,
                  fontSize: '14px',
                  lineHeight: '20px',
                  color: 'var(--color-text-secondary)',
                }}
              >
                Mã OTP đã gửi tới{' '}
                <strong style={{ color: 'var(--color-text-primary)' }}>{email}</strong>
              </p>
            )}
          </header>

          {successMessage ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <Alert type="success" message={successMessage} />
              <Button type="button" fullWidth onClick={() => navigate('/login')}>
                Đi tới đăng nhập
              </Button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
            >
              {serverError && <Alert type="error" message={serverError} />}
              {infoMessage && <Alert type="success" message={infoMessage} />}

              {!initialEmail && (
                <FormInput
                  label="Email"
                  name="email"
                  type="email"
                  inputMode="email"
                  placeholder="nguyenvana@gmail.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setEmailError('');
                    setServerError('');
                  }}
                  error={emailError}
                  required
                />
              )}

              <FormInput
                label="Mã OTP"
                name="otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="Nhập mã 6 chữ số"
                autoComplete="one-time-code"
                value={otp}
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setOtpError('');
                  setServerError('');
                }}
                error={otpError}
                required
              />

              <FormInput
                label="Mật khẩu mới"
                name="newPassword"
                type="password"
                placeholder="Tối thiểu 6 ký tự"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setPasswordError('');
                  setServerError('');
                }}
                error={passwordError}
                required
              />

              <FormInput
                label="Xác nhận mật khẩu mới"
                name="confirmPassword"
                type="password"
                placeholder="Nhập lại mật khẩu mới"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setConfirmError('');
                  setServerError('');
                }}
                error={confirmError}
                required
              />

              <div style={{ marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <Button type="submit" fullWidth loading={loading}>
                  Đặt lại mật khẩu
                </Button>

                <Button
                  type="button"
                  variant="outline-brand"
                  fullWidth
                  disabled={cooldown > 0 || resending}
                  loading={resending}
                  onClick={handleResend}
                >
                  {cooldown > 0 ? `Gửi lại mã OTP (${cooldown}s)` : 'Gửi lại mã OTP'}
                </Button>
              </div>
            </form>
          )}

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
