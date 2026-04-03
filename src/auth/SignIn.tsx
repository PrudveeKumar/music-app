import React from 'react';
import { useAuth } from './AuthContext';

export const SignIn: React.FC = () => {
  const { signInWithGoogle } = useAuth();
  return (
    <div style={{ marginTop: '2rem' }}>
      <p>Sign in to start tracking goals and sessions.</p>
      <button onClick={signInWithGoogle} style={{ padding: '0.5rem 1rem' }}>Sign in with Google</button>
    </div>
  );
};
