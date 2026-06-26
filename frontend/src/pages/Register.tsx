import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Container, Form, Button, Alert } from 'react-bootstrap';
import { api, parseError } from '../api/client';

export default function Register() {
  const nav = useNavigate();
  const { t } = useTranslation();
  const [form, setForm] = useState({
    username: '',
    phone: '',
    password: '',
    aadhaar_number: '',
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);

    try {
      await api.post('/auth/register', form);
      nav('/login', { state: { message: 'Registration successful! Please log in to complete your KYC verification.' } });
    } catch (ex: unknown) {
      setErr(parseError(ex) || t('register.failed') || 'Registration failed. Please check your inputs.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="page-hero" style={{ height: 200 }}>
        <img src="https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=1800&q=80"
          alt="Indian farmland" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 40%' }} />
        <div className="page-hero__overlay" />
        <div className="tricolor-stripe position-absolute top-0 start-0 end-0"><div /><div /><div /></div>
        <div className="position-absolute top-0 start-0 w-100 h-100 d-flex flex-column align-items-center justify-content-center text-center px-3">
          <div className="d-inline-flex align-items-center gap-2 px-3 py-2 rounded-pill mb-3"
            style={{ background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.2)' }}>
            <span>🇮🇳</span>
            <span className="small fw-semibold text-white">GOVERNMENT OF INDIA — KISAN SEVA PORTAL</span>
          </div>
          <h1 className="text-white fw-bold mb-2">{t('register.title') || 'Farmer Registration'}</h1>
          <p className="mb-0" style={{ color: 'rgba(255,255,255,0.7)' }}>
            {t('register.haveAccount') || 'Already have an account?'}{' '}
            <Link to="/login" style={{ color: '#4CAF50', fontWeight: 600 }}>{t('register.loginLink') || 'Log in here'}</Link>
          </p>
        </div>
      </div>

      <Container style={{ maxWidth: 520 }} className="py-4">
        <div className="auth-card">
          <h2 className="h5 fw-bold mb-1" style={{ color: 'var(--text)' }}>Step 1: Create Account</h2>
          <p className="muted mb-4">
            Please fill in your primary details to register. You will complete KYC verification after logging in.
          </p>

          <Form onSubmit={onSubmit}>
            <Form.Group className="mb-3">
              <Form.Label>{t('register.fullName') || 'Username'}</Form.Label>
              <Form.Control value={form.username} onChange={set('username')} placeholder="e.g. Ramesh Kumar" required />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>{t('register.phone') || 'Phone Number'}</Form.Label>
              <Form.Control value={form.phone} onChange={set('phone')} placeholder="10-digit Indian Mobile" required
                pattern="^[6-9]\d{9}$" title="Please enter a valid 10-digit Indian mobile number starting with 6-9." />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>{t('register.aadhaar') || 'Aadhaar Number'}</Form.Label>
              <Form.Control value={form.aadhaar_number} onChange={set('aadhaar_number')} placeholder="12-digit Aadhaar" required
                maxLength={12} minLength={12} pattern="\d{12}" title="Aadhaar must be exactly 12 digits." />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>{t('register.password') || 'Password'}</Form.Label>
              <Form.Control type="password" value={form.password} onChange={set('password')}
                placeholder="At least 6 characters" required minLength={6} />
            </Form.Group>

            {err && <Alert variant="danger">{err}</Alert>}

            <Button type="submit" className="btn btn-primary w-100 py-3 mt-2" disabled={busy}>
              {busy ? 'Creating Account...' : 'Register'}
            </Button>
          </Form>
        </div>
      </Container>
    </div>
  );
}
