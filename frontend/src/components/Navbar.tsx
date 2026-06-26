import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Navbar, Nav, Container, Button } from 'react-bootstrap';
import { useAuth } from '../context/AuthContext';
import LanguageSwitcher from './LanguageSwitcher';

export default function AppNavbar() {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const nav = useNavigate();
  const loc = useLocation();

  const isActive = (path: string) => loc.pathname === path;

  return (
    <Navbar expand="lg" sticky="top" className="agri-navbar">
      <Container fluid className="px-4">
        <Navbar.Brand as={Link} to="/" className="d-flex align-items-center gap-2">
          <div className="brand-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
            </svg>
          </div>
          <span>{t('nav.brand')}</span>
        </Navbar.Brand>

        <Navbar.Toggle aria-controls="agri-nav" />
        <Navbar.Collapse id="agri-nav">
          <Nav className="ms-auto align-items-lg-center gap-lg-1">
            {user ? (
              <>
                {user.role === 'admin' ? (
                  <>
                    <Nav.Link as={Link} to="/admin" active={isActive('/admin')}>{t('nav.queue')}</Nav.Link>
                    <Nav.Link as={Link} to="/admin/analytics" active={isActive('/admin/analytics')}>{t('nav.analytics')}</Nav.Link>
                    <Nav.Link as={Link} to="/admin/demo" active={isActive('/admin/demo')}>{t('nav.demoData')}</Nav.Link>
                  </>
                ) : (
                  <>
                    <Nav.Link as={Link} to="/dashboard" active={isActive('/dashboard')}>{t('nav.dashboard')}</Nav.Link>
                    <Nav.Link as={Link} to="/profile" active={isActive('/profile')}>Profile</Nav.Link>
                    <Nav.Link as={Link} to="/apply" active={isActive('/apply')}>{t('nav.apply')}</Nav.Link>
                  </>
                )}
                <Button
                  variant="outline-secondary"
                  size="sm"
                  className="ms-lg-2 d-flex align-items-center gap-2"
                  onClick={() => { logout(); nav('/'); }}
                  style={{ borderRadius: 10, fontSize: 13, color: 'var(--muted)' }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
                  </svg>
                  {user.farmer_id}
                </Button>
              </>
            ) : (
              <>
                <Nav.Link as={Link} to="/login" active={isActive('/login')}>{t('nav.login')}</Nav.Link>
                <Link to="/register" className="btn btn-primary ms-lg-2" style={{ padding: '8px 18px', fontSize: 13, textDecoration: 'none' }}>
                  {t('nav.register')}
                </Link>
              </>
            )}
            <div className="ms-lg-2 mt-2 mt-lg-0">
              <LanguageSwitcher />
            </div>
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}
