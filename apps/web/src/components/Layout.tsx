import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { useAuth } from '../auth.js';
import { BrandMark } from './BrandMark.js';
import { DotWordmark } from './DotWordmark.js';
import { ThemeToggle } from './ThemeToggle.js';
import { CONTACT_EMAIL, CONTACT_MAILTO } from '../lib/site.js';

/**
 * A link to another page starts at the top. Going back keeps the browser's own scroll
 * position, a link to a section (#updates) goes to that section, and a change of
 * filters on the same page (?status=…) leaves the page where it is.
 */
function useScrollToTopOnNavigate() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const previous = useRef(location);

  useEffect(() => {
    const before = previous.current;
    previous.current = location;
    if (navigationType === 'POP' || location.hash) return;

    const newPage = location.pathname !== before.pathname;
    // A link to the page you are already on (the footer's «الفرص» on the home page).
    const samePageAgain = !newPage && location.search === before.search && location.key !== before.key;
    if (newPage || samePageAgain) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [location, navigationType]);
}

export function Layout() {
  const { user, logout } = useAuth();
  useScrollToTopOnNavigate();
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
        <div className="footer__top">
          <nav className="footer__nav" aria-label="روابط التذييل">
            <Link className="footer__nav-link" to="/">
              الفرص
            </Link>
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
          <p className="footer__meta">
            © {new Date().getFullYear()} طليعة ·{' '}
            <a className="footer__email" href={CONTACT_MAILTO} dir="ltr">
              {CONTACT_EMAIL}
            </a>
          </p>
          <p className="footer__note">تُحدَّث الفرص يوميًا الساعة 6:00 صباحًا</p>
        </div>
        <DotWordmark />
      </footer>
    </div>
  );
}
