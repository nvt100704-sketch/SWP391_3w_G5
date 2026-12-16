import { Outlet } from 'react-router-dom';
import { CustomerMenu } from './CustomerMenu';
import { Header } from './Header';
import { Footer } from './Footer';
import { authStorage } from '../utils/authStorage';

export function CustomerLayout() {
  const user = authStorage.getUser();
  return <div className="storefront-page">
    <Header />
    <main className="account-layout">
      <aside className="account-card">
        <strong>{user?.fullName || user?.email}</strong>
        <CustomerMenu />
      </aside>
      <section className="account-card"><Outlet key={user?.userId} /></section>
    </main>
    <Footer />
  </div>;
}
