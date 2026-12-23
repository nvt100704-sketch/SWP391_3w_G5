import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ApiErrorResponse } from '../../api/axiosClient';
import { profileApi } from '../../api/profileApi';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { FormInput } from '../../components/FormInput';
import { authStorage } from '../../utils/authStorage';
type Feedback = { type: 'success' | 'error'; message: string };
function requestError(error: unknown, fallback: string): Feedback {
  const data = axios.isAxiosError<ApiErrorResponse>(error) ? error.response?.data : undefined;
  const firstFieldError = Object.values(data?.errors ?? {})[0];
  return { type: 'error', message: firstFieldError || data?.message || fallback };
}

export function ChangePasswordPage() {
  const navigate = useNavigate();
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<Feedback>();

  const changePassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setChangingPassword(true);
    setPasswordFeedback(undefined);

    try {
      await profileApi.changePassword({
        currentPassword: String(fields.get('currentPassword') ?? ''),
        newPassword: String(fields.get('newPassword') ?? ''),
        confirmPassword: String(fields.get('confirmPassword') ?? ''),
      });
      form.reset();
      authStorage.clearSession();
      navigate('/login', {
        replace: true,
        state: { message: 'Đổi mật khẩu thành công. Vui lòng đăng nhập lại bằng mật khẩu mới.' },
      });
    } catch (error) {
      setPasswordFeedback(requestError(error, 'Không thể đổi mật khẩu.'));
    } finally {
      setChangingPassword(false);
    }
  };

  return <form className="bs-management-form" onSubmit={changePassword}>
    <h1>Đổi mật khẩu</h1>
    {passwordFeedback && <Alert {...passwordFeedback} />}
    <FormInput label="Mật khẩu hiện tại" name="currentPassword" type="password" autoComplete="current-password" required />
    <FormInput label="Mật khẩu mới" name="newPassword" type="password" autoComplete="new-password" minLength={6} maxLength={100} required />
    <FormInput label="Xác nhận mật khẩu mới" name="confirmPassword" type="password" autoComplete="new-password" required />
    <div className="form-actions">
      <Button type="submit" loading={changingPassword}>Đổi mật khẩu</Button>
    </div>
  </form>;
}
