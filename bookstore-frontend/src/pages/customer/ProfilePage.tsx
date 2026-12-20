import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Profile, profileApi } from '../../api/profileApi';
import { Alert } from '../../components/Alert';
import { productManagementError } from '../../api/productManagementApi';

export function ProfilePage() {
  const { state } = useLocation();
  const [profile, setProfile] = useState<Profile>();
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    profileApi.getOwnProfile().then(data => {
      if (active) setProfile(data);
    }).catch(reason => {
      if (active) setError(productManagementError(reason, 'Không thể tải hồ sơ.'));
    });
    return () => { active = false; };
  }, []);
  if (error) return <Alert type="error" message={error} />;
  if (!profile) return <p role="status">Đang tải hồ sơ...</p>;
  const fields = [
    ['Họ và tên', profile.fullName], ['Ngày sinh', profile.dateOfBirth?.split('-').reverse().join('/')],
    ['Email', profile.email], ['Giới tính', profile.gender],
    ['Số điện thoại', profile.phone], ['Địa chỉ', profile.address],
  ];
  return <>
    <div className="bs-management-heading">
      <h1>Hồ sơ cá nhân</h1>
      <Link className="btn btn-primary btn-md" to="/customer/profile/edit">Chỉnh sửa hồ sơ</Link>
    </div>
    {state?.saved && <Alert type="success" message="Đã cập nhật hồ sơ." />}
    <dl className="account-details">
      {fields.map(([label, value]) => <div key={label}>
        <dt>{label}</dt><dd>{value || 'Chưa cập nhật'}</dd>
      </div>)}
    </dl>
  </>;
}
