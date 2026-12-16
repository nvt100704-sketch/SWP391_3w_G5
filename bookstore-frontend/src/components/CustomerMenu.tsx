import { NavLink, useNavigate } from 'react-router-dom';
import { authApi } from '../api/authApi';

const links = [
  ['profile', 'Hồ sơ cá nhân'],
  ['change-password', 'Đổi mật khẩu'],
  ['orders', 'Đơn hàng của tôi'],
  ['vouchers', 'Ví voucher'],
  ['reviews', 'Nhận xét của tôi'],
  ['notifications', 'Thông báo'],
];

export function CustomerMenu({ close }: { close?: () => void }) {
  const navigate = useNavigate();
  return <nav className="account-menu" aria-label="Điều hướng tài khoản">
    {links.map(([path, label]) =>
      <NavLink key={path} to={'/customer/' + path} onClick={close}>{label}</NavLink>)}
    <button type="button" onClick={async () => {
      await authApi.logout();
      navigate('/login', { replace: true });
    }}>Đăng xuất</button>
  </nav>;
}
