import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({
  children,
  adminOnly,
  allowKycPending,
}: {
  children: React.ReactNode;
  adminOnly?: boolean;
  allowKycPending?: boolean;
}) {
  const { user, loading } = useAuth();
  const { t } = useTranslation();
  if (loading) return <div className="container">{t('common.loading')}</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/dashboard" replace />;
  
  if (user.role === 'farmer' && user.kyc_status === 'pending' && !allowKycPending) {
    return <Navigate to="/kyc" replace />;
  }
  
  return <>{children}</>;
}

