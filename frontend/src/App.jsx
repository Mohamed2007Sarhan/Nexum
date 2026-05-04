import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { LangProvider } from './context/LangContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import Landing from './pages/Landing';
import Auth from './pages/Auth';
import Feed from './pages/Feed';
import Chat from './pages/Chat';
import Profile from './pages/Profile';
import UserPublicProfile from './pages/UserPublicProfile';
import MapPage from './pages/Map';
import Rules from './pages/Rules';

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--void)', color: 'var(--silver-mid)', fontFamily: 'var(--font-latin-display)',
      flexDirection: 'column', gap: 16
    }}>
      <div style={{
        width: 48, height: 48, border: '2px solid rgba(255,255,255,0.1)',
        borderTop: '2px solid #c9a227', borderRadius: '50%',
        animation: 'spin 0.8s linear infinite'
      }} />
      <span style={{ letterSpacing: '0.2em', opacity: 0.5 }}>NEXUM</span>
    </div>
  );
  return isAuthenticated ? children : <Navigate to="/auth" replace />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/auth" element={<Auth />} />
      <Route path="/rules" element={<Rules />} />
      <Route path="/feed" element={<ProtectedRoute><Feed /></ProtectedRoute>} />
      <Route path="/chat" element={<ProtectedRoute><Chat /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
      <Route path="/user/:username" element={<ProtectedRoute><UserPublicProfile /></ProtectedRoute>} />
      <Route path="/map" element={<ProtectedRoute><MapPage /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <LangProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </LangProvider>
    </BrowserRouter>
  );
}
