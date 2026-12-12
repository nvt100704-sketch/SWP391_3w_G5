import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { authApi, MessageResponse } from '../api/authApi';
import { ApiErrorResponse } from '../api/axiosClient';
import { Header } from '../components/Header';
import { FormInput } from '../components/FormInput';
import { Button } from '../components/Button';
import { Alert } from '../components/Alert';

interface FormValues {
  email: string;
  password: string;
}

type FormErrors = Partial<Record<keyof FormValues, string>>;

export const RegisterPage: React.FC = () => {
  const [values, setValues] = useState<FormValues>({
    email: '',
    password: '',
  });
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState<string>('');
  const [successData, setSuccessData] = useState<MessageResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    setServerError('');
  };

  const validate = (): FormErrors => {
    const errors: FormErrors = {};
    if (!values.email.trim()) {
      errors.email = 'Email không được để trống';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      errors.email = 'Email không đúng định dạng';
    }
    if (!values.password) {
      errors.password = 'Mật khẩu không được để trống';
    } else if (values.password.length < 6) {
      errors.password = 'Mật khẩu phải từ 6 ký tự trở lên';
    }
    return errors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');

    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    const trimmedEmail = values.email.trim();
    const defaultFullName = trimmedEmail.split('@')[0] || 'Khách hàng';

    setLoading(true);
    try {
      const response = await authApi.register({
        fullName: defaultFullName,
        email: trimmedEmail,
        password: values.password,
        confirmPassword: values.password,
      });
      setSuccessData(response);
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data) {
        const data = err.response.data;
        if (data.errors) {
          setFieldErrors({
            email: data.errors.email,
            password: data.errors.password,
          });
        }
        setServerError(
          data.message === 'Email already exists'
            ? 'Email đã được sử dụng'
            : data.message || 'Đăng ký thất bại'
        );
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
          padding: '24px 16px',
        }}
      >
        <article
          style={{
            width: '100%',
            maxWidth: '420px',
            backgroundColor: 'var(--color-card-bg)',
            border: '1px solid var(--color-border-subtle)',
            borderRadius: '8px',
            padding: '32px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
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
              Đăng ký
            </h1>
          </header>

          {successData ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <Alert type="success" message={successData.message} />
              <p
                style={{
                  margin: 0,
                  fontSize: '13px',
                  lineHeight: '18px',
                  color: 'var(--color-text-secondary)',
                  textAlign: 'center',
                }}
              >
                Mã OTP đã được gửi tới <strong>{successData.email}</strong>
              </p>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  window.location.href = `/verify-email?email=${encodeURIComponent(successData.email)}`;
                }}
              >
                Tiếp tục xác thực OTP
              </Button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
            >
              {serverError && <Alert type="error" message={serverError} />}

              <FormInput
                label="Email"
                name="email"
                type="email"
                inputMode="email"
                placeholder="nguyenvana@gmail.com"
                autoComplete="email"
                value={values.email}
                onChange={handleChange}
                error={fieldErrors.email}
                required
              />

              <FormInput
                label="Mật khẩu"
                name="password"
                type="password"
                placeholder="Nhập mật khẩu"
                autoComplete="new-password"
                value={values.password}
                onChange={handleChange}
                error={fieldErrors.password}
                required
              />

              <div style={{ marginTop: '4px' }}>
                <Button type="submit" loading={loading}>
                  Đăng ký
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
            <p
              style={{
                margin: 0,
                fontSize: '13px',
                lineHeight: '18px',
                color: 'var(--color-text-secondary)',
              }}
            >
              Đã có tài khoản?{' '}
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
                Đăng nhập
              </Link>
            </p>
          </footer>
        </article>
      </main>
    </div>
  );
};
