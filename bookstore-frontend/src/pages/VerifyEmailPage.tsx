import React, { useEffect, useRef, useState } from 'react';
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

export const VerifyEmailPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialEmail =
    (location.state as LocationState | null)?.email ||
    searchParams.get('email') ||
    '';

  const [email, setEmail] = useState<string>(initialEmail);
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [emailError, setEmailError] = useState<string>('');
  const [otpError, setOtpError] = useState<string>('');
  const [serverError, setServerError] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [infoMessage, setInfoMessage] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [resending, setResending] = useState<boolean>(false);
  const [cooldown, setCooldown] = useState<number>(initialEmail ? 60 : 0);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const formatCountdown = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleBoxChange = (index: number, rawValue: string) => {
    const cleaned = rawValue.replace(/\D/g, '');
    setOtpError('');
    setServerError('');

    if (cleaned.length > 1) {
      const next = [...digits];
      cleaned.slice(0, 6).split('').forEach((char, offset) => {
        if (index + offset < 6) {
          next[index + offset] = char;
        }
      });
      setDigits(next);
      const focusIdx = Math.min(index + cleaned.length, 5);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);

    if (cleaned && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleBoxKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    pasted.split('').forEach((char, idx) => {
      next[idx] = char;
    });
    setDigits(next);
    setOtpError('');
    setServerError('');
    const focusIdx = Math.min(pasted.length, 5);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');
    setInfoMessage('');

    const trimmedEmail = email.trim();
    const otp = digits.join('');
    let hasError = false;

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError('Email không đúng định dạng');
      hasError = true;
    }
    if (!/^\d{6}$/.test(otp)) {
      setOtpError('Mã OTP phải gồm đúng 6 chữ số');
      hasError = true;
    }
    if (hasError) return;

    setLoading(true);
    try {
      const response = await authApi.verifyEmail({
        email: trimmedEmail,
        otp,
      });
      setSuccessMessage(response.message);
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data) {
        const data = err.response.data;
        if (data.errors?.email) setEmailError(data.errors.email);
        if (data.errors?.otp) setOtpError(data.errors.otp);
        setServerError(data.message || 'Xác thực email thất bại');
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
      const response = await authApi.resendOtp({ email: trimmedEmail });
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
              Xác thực email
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
                Nhập mã 6 số đã gửi tới{' '}
                <span
                  style={{
                    fontFamily: 'var(--font-brand)',
                    fontSize: '13px',
                    fontWeight: 600,
                    color: 'var(--color-text-primary)',
                  }}
                >
                  {email}
                </span>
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
              onSubmit={handleVerify}
              noValidate
              style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}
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

              <div>
                <div
                  role="group"
                  aria-label="Mã xác thực 6 số"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(6, 1fr)',
                    gap: '8px',
                  }}
                >
                  {digits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      autoFocus={idx === 0}
                      aria-label={`Số thứ ${idx + 1}`}
                      className="bs-otp-box"
                      value={digit}
                      onChange={(e) => handleBoxChange(idx, e.target.value)}
                      onKeyDown={(e) => handleBoxKeyDown(idx, e)}
                      onPaste={handlePaste}
                    />
                  ))}
                </div>
                {otpError && (
                  <p
                    role="alert"
                    style={{
                      margin: '8px 0 0',
                      fontSize: '12px',
                      lineHeight: '16px',
                      color: 'var(--color-error-text)',
                    }}
                  >
                    {otpError}
                  </p>
                )}
              </div>

              <Button type="submit" fullWidth loading={loading}>
                Xác nhận
              </Button>
            </form>
          )}

          <footer
            style={{
              paddingTop: '12px',
              borderTop: '1px solid var(--color-border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '8px',
              textAlign: 'center',
            }}
          >
            {!successMessage && (
              <p
                style={{
                  margin: 0,
                  fontSize: '13px',
                  lineHeight: '18px',
                  color: 'var(--color-text-secondary)',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                Chưa nhận được mã?{' '}
                <button
                  type="button"
                  disabled={cooldown > 0 || resending}
                  onClick={handleResend}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    fontFamily: 'var(--font-brand)',
                    fontSize: '13px',
                    lineHeight: '18px',
                    fontWeight: 600,
                    color:
                      cooldown > 0 || resending
                        ? 'var(--color-text-muted)'
                        : 'var(--color-brand-teal)',
                    cursor: cooldown > 0 || resending ? 'not-allowed' : 'pointer',
                  }}
                >
                  {cooldown > 0 ? `Gửi lại (${formatCountdown(cooldown)})` : 'Gửi lại'}
                </button>
              </p>
            )}

            <Link
              to="/register"
              style={{
                fontFamily: 'var(--font-brand)',
                fontSize: '13px',
                lineHeight: '18px',
                fontWeight: 600,
                color: 'var(--color-brand-teal)',
                textDecoration: 'none',
              }}
            >
              Quay lại đăng ký
            </Link>
          </footer>
        </article>
      </main>
    </div>
  );
};
