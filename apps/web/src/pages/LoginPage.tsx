import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth.js';

/** Admin sign-in. The public site needs no account; this page is linked from the footer. */
export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') ?? '/admin/listings';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={next} replace />;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
      navigate(next, { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذّر تسجيل الدخول.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-brand">
          <img src="/brand/talea-mark-64.png" alt="" width={36} height={36} style={{ borderRadius: 9 }} />
          <div>
            <h1 style={{ fontSize: '1.5rem' }}>دخول المشرف</h1>
            <p className="panel__note">لإدارة الفرص في طليعة. تصفّح الموقع لا يحتاج إلى حساب.</p>
          </div>
        </div>

        <form className="form" onSubmit={handleSubmit} noValidate>
          <div className="form__row">
            <label className="field__label" htmlFor="email">
              البريد الإلكتروني
            </label>
            <input
              id="email"
              className="input"
              type="email"
              dir="ltr"
              value={email}
              autoComplete="username"
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <div className="form__row">
            <label className="field__label" htmlFor="password">
              كلمة المرور
            </label>
            <input
              id="password"
              className="input"
              type="password"
              value={password}
              autoComplete="current-password"
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>

          {error && (
            <div className="callout callout--error" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
            {busy ? 'يرجى الانتظار…' : 'تسجيل الدخول'}
          </button>
        </form>

        {import.meta.env.DEV && (
          <p className="demo-hint">
            حساب التطوير: <span className="ltr"><code>admin@talea.test</code> / <code>admin12345</code></span>
          </p>
        )}

        <Link className="back-link" to="/" style={{ marginBottom: 0 }}>
          <span aria-hidden="true">→</span> العودة إلى الفرص
        </Link>
      </div>
    </div>
  );
}
