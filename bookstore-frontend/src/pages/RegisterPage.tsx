import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { authApi } from '../api/authApi';
import { ApiErrorResponse } from '../api/axiosClient';
import { Header } from '../components/Header';
import { FormInput } from '../components/FormInput';
import { Button } from '../components/Button';
import { Alert } from '../components/Alert';

interface FormValues {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

type FormErrors = Partial<Record<keyof FormValues, string>>;

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const VN_PHONE_REGEX = /^(03|05|07|08|09)[0-9]{8}$/;

function validateEmailField(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return 'Vui lòng nhập email';
  if (!EMAIL_REGEX.test(trimmed)) return 'Email không đúng định dạng';
  return undefined;
}

function validatePhoneField(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return 'Vui lòng nhập số điện thoại';
  if (!VN_PHONE_REGEX.test(trimmed)) {
    return 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng đầu số 03, 05, 07, 08 hoặc 09';
  }
  return undefined;
}

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const [values, setValues] = useState<FormValues>({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    setServerError('');
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    if (name === 'email') {
      const trimmed = value.trim();
      setValues((prev) => ({ ...prev, email: trimmed }));
      setFieldErrors((prev) => ({ ...prev, email: validateEmailField(trimmed) }));
    } else if (name === 'phone') {
      const trimmed = value.trim();
      setValues((prev) => ({ ...prev, phone: trimmed }));
      setFieldErrors((prev) => ({ ...prev, phone: validatePhoneField(trimmed) }));
    }
  };

  const validate = (): FormErrors => {
    const errors: FormErrors = {};
    if (!values.fullName.trim()) {
      errors.fullName = 'Họ và tên không được để trống';
    } else if (values.fullName.trim().length > 150) {
      errors.fullName = 'Họ và tên tối đa 150 ký tự';
    }

    const emailError = validateEmailField(values.email);
    if (emailError) {
      errors.email = emailError;
    }

    const phoneError = validatePhoneField(values.phone);
    if (phoneError) {
      errors.phone = phoneError;
    }

    if (!values.password) {
      errors.password = 'Mật khẩu không được để trống';
    } else if (values.password.length < 6) {
      errors.password = 'Mật khẩu phải từ 6 ký tự trở lên';
    }

    if (!values.confirmPassword) {
      errors.confirmPassword = 'Xác nhận mật khẩu không được để trống';
    } else if (values.confirmPassword !== values.password) {
      errors.confirmPassword = 'Mật khẩu xác nhận không khớp';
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

    setLoading(true);
    try {
      const trimmedEmail = values.email.trim();
      const trimmedPhone = values.phone.trim();
      const response = await authApi.register({
        fullName: values.fullName.trim(),
        email: trimmedEmail,
        phone: trimmedPhone,
        password: values.password,
        confirmPassword: values.confirmPassword,
      });
      navigate('/verify-email', { state: { email: response.email } });
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data) {
        const data = err.response.data;
        if (data.errors && Object.keys(data.errors).length > 0) {
          setFieldErrors(data.errors as FormErrors);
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
              Đăng ký
            </h1>
          </header>

          <form
            onSubmit={handleSubmit}
            noValidate
            style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
          >
            {serverError && <Alert type="error" message={serverError} />}

            <FormInput
              label="Họ và tên"
              name="fullName"
              type="text"
              placeholder="Nguyễn Văn A"
              autoComplete="name"
              value={values.fullName}
              onChange={handleChange}
              error={fieldErrors.fullName}
              required
            />

            <FormInput
              label="Email"
              name="email"
              type="email"
              inputMode="email"
              placeholder="nguyenvana@gmail.com"
              autoComplete="email"
              value={values.email}
              onChange={handleChange}
              onBlur={handleBlur}
              error={fieldErrors.email}
              required
            />

            <FormInput
              label="Số điện thoại"
              name="phone"
              type="tel"
              inputMode="tel"
              placeholder="0901234567"
              autoComplete="tel"
              value={values.phone}
              onChange={handleChange}
              onBlur={handleBlur}
              error={fieldErrors.phone}
              required
            />

            <div>
              <FormInput
                label="Mật khẩu"
                name="password"
                type="password"
                placeholder="Tối thiểu 6 ký tự"
                autoComplete="new-password"
                value={values.password}
                onChange={handleChange}
                error={fieldErrors.password}
                required
              />
              {!fieldErrors.password && (
                <p
                  style={{
                    margin: '4px 0 0',
                    fontSize: '12px',
                    lineHeight: '16px',
                    color: 'var(--color-text-muted)',
                  }}
                >
                  Mật khẩu tối thiểu 6 ký tự.
                </p>
              )}
            </div>

            <FormInput
              label="Xác nhận mật khẩu"
              name="confirmPassword"
              type="password"
              placeholder="Nhập lại mật khẩu"
              autoComplete="new-password"
              value={values.confirmPassword}
              onChange={handleChange}
              error={fieldErrors.confirmPassword}
              required
            />

            <div style={{ marginTop: '4px' }}>
              <Button type="submit" fullWidth loading={loading}>
                Đăng ký
              </Button>
            </div>
          </form>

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
