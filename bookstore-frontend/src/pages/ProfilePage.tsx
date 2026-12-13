import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Navigate } from 'react-router-dom';
import axios from 'axios';
import { ApiErrorResponse } from '../api/axiosClient';
import { Profile, profileApi } from '../api/profileApi';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { FormInput } from '../components/FormInput';
import { Header } from '../components/Header';
import { authStorage } from '../utils/authStorage';

type Feedback = { type: 'success' | 'error'; message: string };

const panelStyle: React.CSSProperties = {
  padding: '24px',
  backgroundColor: 'var(--color-card-bg)',
  border: '1px solid var(--color-border-subtle)',
  borderRadius: '8px',
  display: 'grid',
  gap: '16px',
};

function requestError(error: unknown, fallback: string): Feedback {
  const data = axios.isAxiosError<ApiErrorResponse>(error) ? error.response?.data : undefined;
  const firstFieldError = Object.values(data?.errors ?? {})[0];
  return { type: 'error', message: firstFieldError || data?.message || fallback };
}

function getCustomerId() {
  const user = authStorage.getUser();
  return authStorage.getToken() && user?.role === 'CUSTOMER' ? user.userId : null;
}

export const ProfilePage: React.FC = () => {
  const customerId = useSyncExternalStore(authStorage.subscribe, getCustomerId);

  if (customerId === null) {
    return <Navigate to={authStorage.getToken() ? '/' : '/login'} replace />;
  }

  return <ProfileContent key={customerId} />;
};


function ProfileContent() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadError, setLoadError] = useState<Feedback>();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<Feedback>();
  const [passwordFeedback, setPasswordFeedback] = useState<Feedback>();

  useEffect(() => {
    let active = true;
    profileApi.getOwnProfile().then(
      (result) => {
        if (active) setProfile(result);
      },
      (error: unknown) => {
        if (active) setLoadError(requestError(error, 'Không thể tải hồ sơ.'));
      },
    );

    return () => {
      active = false;
    };
  }, []);

  const saveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const sessionToken = authStorage.getToken();
    setSaving(true);
    setProfileFeedback(undefined);

    try {
      const updated = await profileApi.updateOwnProfile({
        fullName: String(fields.get('fullName') ?? '').trim(),
        phone: String(fields.get('phone') ?? '').trim() || null,
        dateOfBirth: String(fields.get('dateOfBirth') ?? '') || null,
        gender: String(fields.get('gender') ?? '').trim() || null,
      });
      setProfile(updated);
      setEditing(false);
      setProfileFeedback({ type: 'success', message: 'Đã cập nhật hồ sơ.' });

      const currentUser = authStorage.getUser();
      if (sessionToken && sessionToken === authStorage.getToken() && currentUser?.userId === updated.customerId) {
        authStorage.saveSession(sessionToken, { ...currentUser, fullName: updated.fullName });
      }
    } catch (error) {
      setProfileFeedback(requestError(error, 'Không thể cập nhật hồ sơ.'));
    } finally {
      setSaving(false);
    }
  };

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
      setPasswordFeedback({ type: 'success', message: 'Đã đổi mật khẩu.' });
    } catch (error) {
      setPasswordFeedback(requestError(error, 'Không thể đổi mật khẩu.'));
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <>
      <Header />
      <main style={{ maxWidth: '760px', margin: '0 auto', padding: '24px 16px', display: 'grid', gap: '20px' }}>
        <h1 style={{ margin: 0 }}>Hồ sơ của tôi</h1>

        {loadError && <Alert {...loadError} />}
        {!profile && !loadError && <p role="status">Đang tải hồ sơ...</p>}
        {profile && (
          <>
            <form key={editing ? 'edit-profile' : 'view-profile'} style={panelStyle} onSubmit={saveProfile}>
              <h2 style={{ margin: 0 }}>Thông tin cá nhân</h2>
              {profileFeedback && <Alert {...profileFeedback} />}
              <FormInput label="Email" name="email" type="email" defaultValue={profile.email} readOnly />
              <FormInput label="Họ và tên" name="fullName" defaultValue={profile.fullName} readOnly={!editing} maxLength={150} required />
              <FormInput label="Số điện thoại" name="phone" type="tel" defaultValue={profile.phone ?? ''} readOnly={!editing} maxLength={20} />
              <FormInput label="Ngày sinh" name="dateOfBirth" type="date" defaultValue={profile.dateOfBirth ?? ''} readOnly={!editing} />
              <FormInput label="Giới tính" name="gender" defaultValue={profile.gender ?? ''} readOnly={!editing} maxLength={20} />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                {editing ? (
                  <>
                    <Button type="submit" loading={saving} style={{ width: 'auto' }}>Lưu thay đổi</Button>
                    <Button type="button" variant="secondary" disabled={saving} style={{ width: 'auto' }} onClick={() => {
                      setEditing(false);
                      setProfileFeedback(undefined);
                    }}>Hủy</Button>
                  </>
                ) : (
                  <Button type="button" style={{ width: 'auto' }} onClick={() => {
                    setEditing(true);
                    setProfileFeedback(undefined);
                  }}>Chỉnh sửa hồ sơ</Button>
                )}
              </div>
            </form>

            <form style={panelStyle} onSubmit={changePassword}>
              <h2 style={{ margin: 0 }}>Đổi mật khẩu</h2>
              {passwordFeedback && <Alert {...passwordFeedback} />}
              <FormInput label="Mật khẩu hiện tại" name="currentPassword" type="password" autoComplete="current-password" required />
              <FormInput label="Mật khẩu mới" name="newPassword" type="password" autoComplete="new-password" minLength={6} maxLength={100} required />
              <FormInput label="Xác nhận mật khẩu mới" name="confirmPassword" type="password" autoComplete="new-password" required />
              <Button type="submit" loading={changingPassword} style={{ width: 'auto', justifySelf: 'start' }}>Đổi mật khẩu</Button>
            </form>
          </>
        )}
      </main>
    </>
  );
}
