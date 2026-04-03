import React from 'react';
import { useAuth } from '../auth/AuthContext';

export const AuthStatus: React.FC = () => {
  const { user, loading, signOut } = useAuth();

  if (loading) {
    return <div style={{ padding: '1rem', background: '#f0f8ff', borderRadius: '4px' }}>
      🔄 Loading authentication...
    </div>;
  }

  if (user) {
    return (
      <div style={{ padding: '1rem', background: '#f0fff0', borderRadius: '4px', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          {user.user_metadata?.avatar_url && (
            <img 
              src={user.user_metadata.avatar_url} 
              alt="Profile" 
              style={{ width: '40px', height: '40px', borderRadius: '50%' }}
            />
          )}
          <div>
            <div><strong>{user.user_metadata?.full_name || user.email}</strong></div>
            <div style={{ fontSize: '0.9em', color: '#666' }}>{user.email}</div>
            <div style={{ fontSize: '0.8em', color: '#888' }}>ID: {user.id}</div>
          </div>
          <button onClick={signOut} style={{ marginLeft: 'auto', padding: '0.5rem' }}>
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return null;
};
