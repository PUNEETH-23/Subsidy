import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import ApplyWizard from './pages/ApplyWizard';
import ApplicationStatus from './pages/ApplicationStatus';
import KYCVerification from './pages/KYCVerification';
import AddLandCard from './pages/AddLandCard';
import BankDetails from './pages/BankDetails';
import Profile from './pages/Profile';
import AssistantWidget from './components/AssistantWidget';
import AdminQueue from './pages/admin/Queue';
import AdminAnalytics from './pages/admin/Analytics';
import AdminAuditTimeline from './pages/admin/AuditTimeline';
import AdminDemoData from './pages/admin/DemoData';

export default function App() {
  const location = useLocation();
  const isLanding = location.pathname === '/';

  return (
    <div className="d-flex flex-column min-vh-100">
      {!isLanding && <Navbar />}
      <Layout>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/kyc"
            element={<ProtectedRoute allowKycPending><KYCVerification /></ProtectedRoute>}
          />
          <Route
            path="/add-land-card"
            element={<ProtectedRoute><AddLandCard /></ProtectedRoute>}
          />
          <Route
            path="/bank-details"
            element={<ProtectedRoute><BankDetails /></ProtectedRoute>}
          />
          <Route
            path="/dashboard"
            element={<ProtectedRoute><Dashboard /></ProtectedRoute>}
          />
          <Route
            path="/profile"
            element={<ProtectedRoute><Profile /></ProtectedRoute>}
          />
          <Route
            path="/apply"
            element={<ProtectedRoute><ApplyWizard /></ProtectedRoute>}
          />
          <Route
            path="/applications/:id"
            element={<ProtectedRoute><ApplicationStatus /></ProtectedRoute>}
          />
          <Route
            path="/admin"
            element={<ProtectedRoute adminOnly><AdminQueue /></ProtectedRoute>}
          />
          <Route
            path="/admin/analytics"
            element={<ProtectedRoute adminOnly><AdminAnalytics /></ProtectedRoute>}
          />
          <Route
            path="/admin/audit/:id"
            element={<ProtectedRoute adminOnly><AdminAuditTimeline /></ProtectedRoute>}
          />
          <Route
            path="/admin/demo"
            element={<ProtectedRoute adminOnly><AdminDemoData /></ProtectedRoute>}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
      <Footer />
      <AssistantWidget />
    </div>
  );
}
