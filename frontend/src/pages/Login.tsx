import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Row, Col, Alert, Button, Form } from 'react-bootstrap';
import { useAuth } from '../context/AuthContext';
import { parseError } from '../api/client';

const FARM_SLIDES = [
  { img: 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=1200&q=80', caption: 'Golden wheat fields of Punjab' },
  { img: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=1200&q=80', caption: 'Rice paddies of the Gangetic plains' },
  { img: 'https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=1200&q=80', caption: 'Aerial view of fertile farmlands' },
];

export default function Login() {
  const { login } = useAuth();
  const { t } = useTranslation();
  const nav = useNavigate();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [slide] = useState(() => Math.floor(Math.random() * FARM_SLIDES.length));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const u = await login(phone, password);
      nav(u.role === 'admin' ? '/admin' : '/dashboard');
    } catch (ex: unknown) {
      setErr(parseError(ex) || t('login.failed'));
    } finally {
      setBusy(false);
    }
  };

  const farm = FARM_SLIDES[slide];

  return (
    <Row className="g-0 auth-page">
      <Col md={6} className="login-img-panel p-0">
        <img src={farm.img} alt="Indian farmland"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, rgba(27,94,32,0.88) 0%, rgba(46,125,50,0.65) 60%, rgba(38,50,56,0.4) 100%)' }} />
        <div className="tricolor-stripe" style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
          <div /><div /><div />
        </div>
        <div className="d-flex flex-column justify-content-between h-100 p-4 p-lg-5 position-relative">
          <div>
            <div className="d-flex align-items-center gap-2 mb-5">
              <div className="brand-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
                </svg>
              </div>
              <div>
                <div className="text-white fw-bold fs-5">AgriVerify</div>
                <div style={{ color: 'rgba(255,255,255,0.55)', fontSize: 11 }}>Kisan Seva Portal</div>
              </div>
            </div>
            <div style={{ color: '#4CAF50', fontSize: 12, letterSpacing: '0.15em', textTransform: 'uppercase', fontWeight: 600, marginBottom: 12 }}>
              🇮🇳 Government of India Initiative
            </div>
            <h2 className="text-white fw-bold mb-3" style={{ fontSize: '2rem', lineHeight: 1.15 }}>
              Empowering<br />
              <span style={{ background: 'linear-gradient(135deg, #4CAF50, #FFC107)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                14 Crore
              </span>
              <br />Farming Families
            </h2>
            <p style={{ color: 'rgba(255,255,255,0.65)', fontSize: 15, lineHeight: 1.7, maxWidth: 300 }}>
              Satellite-verified crop data, AI eligibility scoring, and direct benefit transfers — delivered with full transparency.
            </p>
          </div>
          <div className="row g-2">
            {[
              { val: 'XGBoost', label: 'AI Decision Engine', icon: '🤖' },
              { val: '11+ Rules', label: 'Fraud Detection', icon: '🛡️' },
              { val: 'SHA-256', label: 'Audit Trail', icon: '⛓️' },
              { val: 'Sentinel-2', label: 'Satellite Verification', icon: '🛰️' },
            ].map(s => (
              <div key={s.label} className="col-6">
                <div className="rounded-3 p-3" style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)' }}>
                  <div>{s.icon}</div>
                  <div style={{ color: '#4CAF50', fontSize: 20, fontWeight: 800 }}>{s.val}</div>
                  <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11 }}>{s.label}</div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 16, fontSize: 12, color: 'rgba(255,255,255,0.45)' }}>
            📷 {farm.caption}
          </div>
        </div>
      </Col>

      <Col md={6} className="d-flex align-items-center justify-content-center p-4 p-lg-5 position-relative">
        <div style={{ width: '100%', maxWidth: 420 }}>
          <div className="text-center mb-4">
            <div className="d-inline-flex align-items-center gap-2 px-3 py-2 rounded-pill mb-3"
              style={{ background: 'var(--secondary-light)', border: '1px solid rgba(76,175,80,0.3)' }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--success)', display: 'inline-block' }} />
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--primary)' }}>🌾 Kisan Seva Portal</span>
            </div>
            <h1 className="fw-bold mb-2" style={{ fontSize: 30, color: 'var(--text)' }}>{t('login.title')}</h1>
            <p className="muted mb-0">
              {t('login.noAccount')}{' '}
              <Link to="/register" style={{ color: 'var(--primary)', fontWeight: 600 }}>{t('login.registerHere')}</Link>
            </p>
          </div>

          <div className="auth-card">
            <Form onSubmit={onSubmit}>
              <Form.Group className="mb-3">
                <Form.Label>{t('login.phone')}</Form.Label>
                <div className="position-relative">
                  <span className="position-absolute top-50 translate-middle-y ps-3">📱</span>
                  <Form.Control value={phone} onChange={(e) => setPhone(e.target.value)}
                    placeholder={t('login.phonePlaceholder')} style={{ paddingLeft: 42 }} />
                </div>
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>{t('login.password')}</Form.Label>
                <div className="position-relative">
                  <span className="position-absolute top-50 translate-middle-y ps-3">🔒</span>
                  <Form.Control type="password" value={password} onChange={(e) => setPassword(e.target.value)} style={{ paddingLeft: 42 }} />
                </div>
              </Form.Group>

              {err && <Alert variant="danger" className="py-2 small">⚠ {err}</Alert>}

              <Button type="submit" className="btn btn-primary w-100 mt-2 py-3" disabled={busy}>
                {busy ? '⏳ ' + t('login.signingIn') : '→ ' + t('login.signIn')}
              </Button>
            </Form>

            <div className="d-flex align-items-center gap-3 my-4">
              <div className="flex-grow-1 border-top" style={{ borderColor: 'var(--border) !important' }} />
              <span className="small muted">Demo credentials</span>
              <div className="flex-grow-1 border-top" style={{ borderColor: 'var(--border) !important' }} />
            </div>

            <div className="rounded-3 p-3" style={{ background: 'var(--accent-light)', border: '1px solid rgba(255,193,7,0.35)' }}>
              <div className="small fw-semibold mb-1" style={{ color: '#B45309' }}>🔑 Demo Accounts (Click to Autofill)</div>
              <div className="small muted">
                Phone: <b style={{ color: 'var(--text)' }}>9999999999</b> / Password: <b style={{ color: 'var(--text)' }}>admin123</b>
              </div>
              <div className="d-flex gap-2 mt-2">
                <Button variant="outline-secondary" size="sm" className="flex-fill"
                  onClick={() => { setPhone('9900000011'); setPassword('secret123'); }}>
                  👨‍🌾 Farmer
                </Button>
                <Button variant="outline-secondary" size="sm" className="flex-fill"
                  onClick={() => { setPhone('9999999999'); setPassword('admin123'); }}>
                  🔑 Admin
                </Button>
              </div>
            </div>
          </div>

          <div className="text-center mt-4 small muted">
            <div>Ministry of Agriculture &amp; Farmers Welfare, Government of India</div>
            <div className="mt-1 d-flex align-items-center justify-content-center gap-1">
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--success)' }} />
              All systems operational · NIC secured
            </div>
          </div>
        </div>
      </Col>
    </Row>
  );
}
