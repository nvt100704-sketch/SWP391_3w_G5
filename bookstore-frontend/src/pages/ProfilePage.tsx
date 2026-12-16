import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ApiErrorResponse } from '../api/axiosClient';
import { authApi } from '../api/authApi';
import { Profile, profileApi } from '../api/profileApi';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { FormInput } from '../components/FormInput';
import { Header } from '../components/Header';
import { MyFeedbackList } from '../components/MyFeedbackList';
import { SavedVoucherList } from '../components/SavedVoucherList';
import { authStorage } from '../utils/authStorage';
import administrativeUnits from '../data/administrative-units.json';

type Feedback = { type: 'success' | 'error'; message: string };

const genderOptions = ['Nam', 'Nữ', 'Khác'];
const fullNamePattern = " *\\p{L}[\\p{L}\\p{M} .’'\\-]*";

function getBirthDateBounds() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date());
  const year = Number(parts.find(({ type }) => type === 'year')?.value);
  const month = Number(parts.find(({ type }) => type === 'month')?.value);
  const day = Number(parts.find(({ type }) => type === 'day')?.value);

  const yearsAgo = (years: number, extraDays = 0) => {
    const cutoffYear = year - years;
    const lastDayOfMonth = new Date(Date.UTC(cutoffYear, month, 0)).getUTCDate();
    return new Date(Date.UTC(cutoffYear, month - 1, Math.min(day, lastDayOfMonth) + extraDays))
      .toISOString().slice(0, 10);
  };

  return { earliest: yearsAgo(131, 1), latest: yearsAgo(16) };
}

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
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [section, setSection] = useState('profile');
  const [loadError, setLoadError] = useState<Feedback>();
  const [editing, setEditing] = useState(false);
  const [province, setProvince] = useState('');
  const [ward, setWard] = useState('');
  const [addressDetail, setAddressDetail] = useState('');
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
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
        address: province && ward && addressDetail.trim() ? [addressDetail.trim(), ward, province].join(', ') : null,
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

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await authApi.logout();
      navigate('/login');
    } finally {
      setLoggingOut(false);
    }
  };

  const birthDateBounds = getBirthDateBounds();

  return (
    <>
      <Header />
      <main style={{ maxWidth: '1100px', margin: '0 auto', padding: '24px 16px', display: 'grid', gap: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <h1 style={{ margin: 0 }}>Hồ sơ của tôi</h1>
          <Button
            type="button"
            variant="secondary"
            loading={loggingOut}
            style={{ width: 'auto' }}
            onClick={handleLogout}
          >
            Đăng xuất
          </Button>
        </div>

        <nav aria-label="Điều hướng tài khoản" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {[
            ['profile', 'Hồ sơ cá nhân'], ['password', 'Đổi mật khẩu'], ['orders', 'Đơn hàng của tôi'],
            ['vouchers', 'Ví voucher'], ['notifications', 'Thông báo'], ['reviews', 'Nhận xét của tôi'],
          ].map(([key, label]) => (
            <button key={key} type="button" aria-current={section === key ? 'page' : undefined}
              onClick={() => setSection(key)} style={{ padding: '10px 14px', cursor: 'pointer',
                border: '1px solid var(--color-border-subtle)', borderRadius: '8px',
                background: section === key ? 'var(--color-brand-teal)' : 'var(--color-card-bg)',
                color: section === key ? 'white' : 'inherit' }}>{label}</button>
          ))}
        </nav>
        {section === 'vouchers' && (
          <div style={panelStyle}>
            <h2 style={{ margin: 0 }}>Ví voucher của tôi</h2>
            <SavedVoucherList />
          </div>
        )}
        {section === 'reviews' && (
          <div style={panelStyle}>
            <h2 style={{ margin: 0 }}>Nhận xét của tôi</h2>
            <MyFeedbackList />
          </div>
        )}
        {section !== 'profile' && section !== 'password' && section !== 'vouchers' && section !== 'reviews' && <div style={panelStyle} />}
        {loadError && <Alert {...loadError} />}
        {!profile && !loadError && <p role="status">Đang tải hồ sơ...</p>}
        {profile && (section === 'profile' || section === 'password') && (
          <>
            {section === 'profile' && <form key={editing ? 'edit-profile' : 'view-profile'} style={panelStyle} onSubmit={saveProfile}>
              <h2 style={{ margin: 0 }}>Thông tin cá nhân</h2>
              {profileFeedback && <Alert {...profileFeedback} />}
              <FormInput label="Email" name="email" type="email" defaultValue={profile.email} readOnly />
              <FormInput
                label="Họ và tên"
                name="fullName"
                defaultValue={profile.fullName}
                readOnly={!editing}
                maxLength={150}
                pattern={fullNamePattern}
                title="Họ và tên chỉ được chứa chữ và dấu phân cách tên"
                required
              />
              <FormInput label="Số điện thoại" name="phone" type="tel" defaultValue={profile.phone ?? ''} readOnly={!editing} maxLength={10} pattern="0[0-9]{9}" title="Số điện thoại gồm 10 chữ số, bắt đầu bằng 0" />
              <FormInput
                label="Ngày sinh"
                name="dateOfBirth"
                type="date"
                defaultValue={profile.dateOfBirth ?? ''}
                min={birthDateBounds.earliest}
                max={birthDateBounds.latest}
                title="Bạn phải từ đủ 16 tuổi và không quá 130 tuổi"
                onInvalid={(event) => event.currentTarget.setCustomValidity(event.currentTarget.validity.valueMissing ? 'Vui lòng nhập ngày sinh.' : 'Bạn phải từ đủ 16 tuổi và không quá 130 tuổi.')}
                onInput={(event) => event.currentTarget.setCustomValidity('')}
                readOnly={!editing}
                required={editing}
              />
              {editing ? (
                <div style={{ display: 'grid', gap: '4px' }}>
                  <label htmlFor="gender" style={{ fontFamily: 'var(--font-brand)', fontSize: '13px', fontWeight: 600 }}>
                    Giới tính
                  </label>
                  <select id="gender" name="gender" className="bs-input" defaultValue={profile.gender ?? ''}>
                    <option value="">Không cung cấp</option>
                    {profile.gender && !genderOptions.includes(profile.gender) && (
                      <option value={profile.gender}>Giá trị cũ không hợp lệ, vui lòng chọn lại</option>
                    )}
                    {genderOptions.map((gender) => <option key={gender} value={gender}>{gender}</option>)}
                  </select>
                </div>
              ) : (
                <FormInput label="Giới tính" name="gender" value={profile.gender ?? ''} readOnly />
              )}
              {editing ? (
                <div style={{ display: 'grid', gap: '12px' }}>
                  <label htmlFor="province">Tỉnh / thành phố</label>
                  <select id="province" className="bs-input" value={province}
                    required={Boolean(ward || addressDetail.trim())}
                    onChange={(event) => { setProvince(event.target.value); setWard(''); }}>
                    <option value="">Chọn tỉnh / thành phố</option>
                    {administrativeUnits.map((unit) => <option key={unit.name} value={unit.name}>{unit.name}</option>)}
                  </select>
                  <label htmlFor="ward">Xã / phường</label>
                  <select id="ward" className="bs-input" value={ward} disabled={!province}
                    required={Boolean(province || addressDetail.trim())} onChange={(event) => setWard(event.target.value)}>
                    <option value="">Chọn xã / phường</option>
                    {administrativeUnits.find((unit) => unit.name === province)?.wards.map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                  <FormInput label="Địa chỉ chi tiết" name="addressDetail" value={addressDetail}
                    onChange={(event) => setAddressDetail(event.target.value)} maxLength={400}
                    required={Boolean(province || ward)} placeholder="Số nhà, tên đường, khu phố..." />
                </div>
              ) : <FormInput label="Địa chỉ" name="address" value={profile.address ?? ''} readOnly />}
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
                    const parts = (profile.address ?? '').split(', ');
                    const savedProvince = parts.length >= 3 ? parts[parts.length - 1] ?? '' : '';
                    const savedWard = parts.length >= 3 ? parts[parts.length - 2] ?? '' : '';
                    const knownProvince = administrativeUnits.find((unit) => unit.name === savedProvince);
                    if (knownProvince?.wards.includes(savedWard)) {
                      setProvince(savedProvince);
                      setWard(savedWard);
                      setAddressDetail(parts.slice(0, -2).join(', '));
                    } else {
                      setProvince('');
                      setWard('');
                      setAddressDetail(profile.address ?? '');
                    }
                    setEditing(true);
                    setProfileFeedback(undefined);
                  }}>Chỉnh sửa hồ sơ</Button>
                )}
              </div>
            </form>}

            {section === 'password' && <form style={panelStyle} onSubmit={changePassword}>
              <h2 style={{ margin: 0 }}>Đổi mật khẩu</h2>
              {passwordFeedback && <Alert {...passwordFeedback} />}
              <FormInput label="Mật khẩu hiện tại" name="currentPassword" type="password" autoComplete="current-password" required />
              <FormInput label="Mật khẩu mới" name="newPassword" type="password" autoComplete="new-password" minLength={6} maxLength={100} required />
              <FormInput label="Xác nhận mật khẩu mới" name="confirmPassword" type="password" autoComplete="new-password" required />
              <Button type="submit" loading={changingPassword} style={{ width: 'auto', justifySelf: 'start' }}>Đổi mật khẩu</Button>
            </form>}
          </>
        )}
      </main>
    </>
  );
}
