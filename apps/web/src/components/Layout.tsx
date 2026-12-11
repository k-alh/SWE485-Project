import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.js';
import { BrandMark } from './BrandMark.js';
import { ThemeToggle } from './ThemeToggle.js';
import { CONTACT_EMAIL, CONTACT_MAILTO } from '../lib/site.js';

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        انتقل إلى المحتوى
      </a>

      <header className="topbar">
        <div className="topbar__inner">
          <Link to="/" className="wordmark" aria-label="طليعة — الصفحة الرئيسية">
            <BrandMark />
            <span>طليعة</span>
          </Link>

          <nav className="nav" aria-label="القائمة الرئيسية">
            <NavLink to="/" end>
              الفرص
            </NavLink>
            <NavLink to="/about">عن طليعة</NavLink>
            {user?.role === 'admin' && (
              <NavLink to="/admin" end>
                إضافة بالذكاء الاصطناعي
              </NavLink>
            )}
            {user?.role === 'admin' && <NavLink to="/admin/listings">إدارة الفرص</NavLink>}
          </nav>

          <div className="topbar__account">
            <ThemeToggle />
            {user && (
              <>
                <span className="account-chip" title={user.email}>
                  {user.name}
                  <span className="account-chip__role">مشرف</span>
                </span>
                <button type="button" className="btn btn--ghost btn--small" onClick={handleLogout}>
                  تسجيل الخروج
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main" className="page">
        <Outlet />
      </main>

      <footer className="footer">
        <div className="footer__inner">
          <div className="footer__brand">
            <Link to="/" className="footer__wordmark" aria-label="طليعة — الصفحة الرئيسية">
              <BrandMark />
              طليعة
            </Link>
            <p>
              فرص التدريب التعاوني وبرامج تطوير الخريجين في السعودية في مكان واحد، مع آخر موعد ورابط
              التقديم الرسمي لكل جهة.
            </p>
          </div>

          <nav className="footer__nav" aria-label="روابط التذييل">
            <Link className="footer__nav-link" to="/about">
              عن طليعة
            </Link>
            <a className="footer__nav-link" href={CONTACT_MAILTO}>
              تواصل معنا
            </a>
            {!user && (
              <Link className="footer__nav-link footer__nav-link--quiet" to="/login">
                دخول المشرف
              </Link>
            )}
          </nav>
        </div>

        <div className="footer__bottom">
          <p>© {new Date().getFullYear()} طليعة</p>
          <a className="footer__email" href={CONTACT_MAILTO} dir="ltr">
            {CONTACT_EMAIL}
          </a>
        </div>
      </footer>
    </div>
  );
}
