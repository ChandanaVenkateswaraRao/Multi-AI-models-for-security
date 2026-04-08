import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar       from './components/Navbar';
import Home         from './pages/Home';
import Dashboard    from './pages/Dashboard';
import Login        from './pages/Login';
import Register     from './pages/Register';
import FakeNews     from './pages/FakeNews';
import HateSpeech   from './pages/HateSpeech';
import FakeJob      from './pages/FakeJob';
import DocumentForge from './pages/DocumentForge';
import VideoSummary from './pages/VideoSummary';
import Detect       from './pages/Detect';
import './index.css';

function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return (
    <div style={{
      minHeight: '100vh', background: '#07070e',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: 'rgba(255,255,255,0.2)', fontFamily: "'Space Mono',monospace", fontSize: 13
    }}>
      Loading...
    </div>
  );
  return user ? children : <Navigate to="/login" />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
        <Routes>
          <Route path="/login"    element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route path="/" element={
            <PrivateRoute><Home /></PrivateRoute>
          } />
          <Route path="/detect" element={
            <PrivateRoute><Detect /></PrivateRoute>
          } />
          <Route path="/fake-news" element={
            <PrivateRoute><FakeNews /></PrivateRoute>
          } />
          <Route path="/hate-speech" element={
            <PrivateRoute><HateSpeech /></PrivateRoute>
          } />
          <Route path="/fake-job" element={
            <PrivateRoute><FakeJob /></PrivateRoute>
          } />
          <Route path="/document-forgery" element={
            <PrivateRoute><DocumentForge /></PrivateRoute>
          } />
          <Route path="/video-summary" element={
            <PrivateRoute><VideoSummary /></PrivateRoute>
          } />
          <Route path="/dashboard" element={
            <PrivateRoute><Dashboard /></PrivateRoute>
          } />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}