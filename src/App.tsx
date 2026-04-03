import React from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { SignIn } from './auth/SignIn';
import { Dashboard } from './features/Dashboard';
import { RequireAuth } from './auth/RequireAuth';
import { AuthStatus } from './features/AuthStatus';
import { useAutoSync } from './hooks/useAutoSync';

export default function App() {
  const { user } = useAuth();
  useAutoSync(); // Enable background sync
  
  return (
    <div style={{ fontFamily: 'system-ui', padding: '1rem' }}>
      <header style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
        <h1 style={{ margin: 0, fontSize: '1.25rem' }}>Study + Music</h1>
        <nav style={{ display: 'flex', gap: '0.75rem' }}>
          <Link to="/">Home</Link>
          {user && <Link to="/dashboard">Dashboard</Link>}
        </nav>
      </header>
      <AuthStatus />
      <Routes>
        <Route path="/" element={user ? <Dashboard /> : <SignIn />} />
        <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
      </Routes>
    </div>
  );
}
