import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ApiErrorResponse } from '../../api/axiosClient';
import { Profile, profileApi } from '../../api/profileApi';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { FormInput } from '../../components/FormInput';
type Feedback = { type: 'success' | 'error'; message: string };
function requestError(error: unknown, fallback: string): Feedback {
  const data = axios.isAxiosError<ApiErrorResponse>(error) ? error.response?.data : undefined;
  const firstFieldError = Object.values(data?.errors ?? {})[0];
  return { type: 'error', message: firstFieldError || data?.message || fallback };
}
import { authStorage } from '../../utils/authStorage';
import administrativeUnits from '../../data/administrative-units.json';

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

export function UpdateProfilePage() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadError, setLoadError] = useState<Feedback>();
  const [province, setProvince] = useState('');
  const [ward, setWard] = useState('');
  const [addressDetail, setAddressDetail] = useState('');
  const [saving, setSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<Feedback>();

  useEffect(() => {
    let active = true;
    profileApi.getOwnProfile().then(
      (result) => {
        if (!active) return;
        setProfile(result);
        const parts = (result.address ?? '').split(', ');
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
          setAddressDetail(result.address ?? '');
        }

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
      const currentUser = authStorage.getUser();
      if (sessionToken && sessionToken === authStorage.getToken() && currentUser?.userId === updated.customerId) {
        authStorage.saveSession(sessionToken, { ...currentUser, fullName: updated.fullName });
      }
      navigate('/customer/profile', { replace: true, state: { saved: true } });
      } catch (error) {
        setProfileFeedback(requestError(error, 'Không thể cập nhật hồ sơ.'));
      } finally {
        setSaving(false);
      }
    };

  const birthDateBounds = getBirthDateBounds();
  if (loadError) return <Alert {...loadError} />;
  if (!profile) return <p role="status">Đang tải hồ sơ...</p>;
  return <form className="bs-management-form" onSubmit={saveProfile}>
    <h1>Cập nhật hồ sơ</h1>
    {profileFeedback && <Alert {...profileFeedback} />}
    <div>Email<br /><strong>{profile.email}</strong></div>
    <FormInput
      label="Họ và tên"
      name="fullName"
      defaultValue={profile.fullName}
      maxLength={150}
      pattern={fullNamePattern}
      title="Họ và tên chỉ được chứa chữ và dấu phân cách tên"
      required
    />
    <FormInput label="Số điện thoại" name="phone" type="tel" defaultValue={profile.phone ?? ''}  maxLength={10} pattern="0[0-9]{9}" title="Số điện thoại gồm 10 chữ số, bắt đầu bằng 0" />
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
      required
    />
    <div className="bs-management-field">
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
    <div className="bs-management-field">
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
    <div className="form-actions">
      <Button type="button" variant="outline-neutral" disabled={saving} onClick={() => navigate('/customer/profile')}>Quay lại</Button>
      <Button type="submit" loading={saving}>Lưu thông tin</Button>
    </div>
  </form>;
}
