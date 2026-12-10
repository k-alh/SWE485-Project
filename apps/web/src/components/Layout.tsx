import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.js';
import { ThemeToggle } from './ThemeToggle.js';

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

      <div className="announce">
        <div className="announce__inner">
          <svg
            className="announce__icon"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6l7-3z" />
            <path d="M9 12l2 2 4-4" />
          </svg>
          <span>نموذج أولي أكاديمي لمقرر SWE485 — تحقّق دائمًا من التفاصيل في صفحة التقديم الرسمية</span>
        </div>
      </div>

      <header className="topbar">
        <div className="topbar__inner">
          <Link to="/" className="wordmark" aria-label="طليعة — الصفحة الرئيسية">
            <img
              className="wordmark__mark"
              src="/brand/talea-mark-64.png"
              alt=""
              width={30}
              height={30}
              decoding="async"
            />
            <span>طليعة</span>
          </Link>

          <nav className="nav" aria-label="القائمة الرئيسية">
            <NavLink to="/" end>
              الفرص
            </NavLink>
            {user && user.role !== 'admin' && <NavLink to="/tracker">متابعتي</NavLink>}
            {user?.role === 'admin' && (
              <NavLink to="/admin" end>
                إضافة بالذكاء الاصطناعي
              </NavLink>
            )}
            {user?.role === 'admin' && <NavLink to="/admin/listings">إدارة الفرص</NavLink>}
          </nav>

          <div className="topbar__account">
            <ThemeToggle />
            {user ? (
              <>
                <span className="account-chip" title={user.email}>
                  {user.name}
                  <span className="account-chip__role">{user.role === 'admin' ? 'مشرف' : 'طالب'}</span>
                </span>
                <button type="button" className="btn btn--ghost btn--small" onClick={handleLogout}>
                  تسجيل الخروج
                </button>
              </>
            ) : (
              <Link className="btn btn--invert btn--small" to="/login">
                تسجيل الدخول
              </Link>
            )}
          </div>
        </div>
      </header>

      <main id="main" className="page">
        <Outlet />
      </main>

      <footer className="footer">
        <div className="footer__inner">
          <p>
            طليعة نموذج أولي لمشروع دراسي. تُحدَّث فرص التدريب التعاوني يوميًا من مصادر عامة، ولا
            يتم تقديم أي طلبات من خلال المنصة — التقديم يكون عبر صفحة الجهة الرسمية.
          </p>
          <p>© {new Date().getFullYear()} طليعة</p>
        </div>
      </footer>
    </div>
  );
}
