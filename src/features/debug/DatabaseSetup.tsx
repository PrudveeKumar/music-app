import React, { useState, useEffect } from 'react';
import { supabase } from '../../auth/AuthContext';

export const DatabaseSetup: React.FC = () => {
  const [tablesExist, setTablesExist] = useState<{[key: string]: boolean}>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const checkTables = async () => {
    setLoading(true);
    setError(null);
    
    const tables = ['goals', 'tasks', 'user_profiles', 'buddy_connections', 'shared_streaks', 'activity_feed'];
    const results: {[key: string]: boolean} = {};
    
    for (const table of tables) {
      try {
        const { error } = await supabase.from(table).select('*').limit(1);
        results[table] = !error;
        if (error) {
          console.log(`Table ${table} error:`, error.message);
        }
      } catch (err) {
        results[table] = false;
        console.log(`Table ${table} exception:`, err);
      }
    }
    
    setTablesExist(results);
    setLoading(false);
  };

  useEffect(() => {
    checkTables();
  }, []);

  const allTablesExist = Object.values(tablesExist).every(exists => exists);
  const missingTables = Object.entries(tablesExist)
    .filter(([_, exists]) => !exists)
    .map(([table, _]) => table);

  if (loading) {
    return (
      <div style={{ 
        padding: '1rem', 
        background: '#e3f2fd', 
        borderRadius: '8px', 
        marginBottom: '1rem' 
      }}>
        <div>🔍 Checking database setup...</div>
      </div>
    );
  }

  if (allTablesExist) {
    return (
      <div style={{ 
        padding: '1rem', 
        background: '#e8f5e8', 
        borderRadius: '8px', 
        marginBottom: '1rem' 
      }}>
        <div style={{ color: '#2e7d32', fontWeight: 'bold', marginBottom: '0.5rem' }}>
          ✅ Database Setup Complete
        </div>
        <div style={{ fontSize: '0.9em', color: '#666' }}>
          All required tables are present and accessible.
        </div>
        <button 
          onClick={checkTables}
          style={{ 
            marginTop: '0.5rem',
            padding: '0.25rem 0.75rem',
            background: '#4CAF50',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          🔄 Recheck
        </button>
      </div>
    );
  }

  return (
    <div style={{ 
      padding: '1rem', 
      background: '#fff3e0', 
      borderRadius: '8px', 
      marginBottom: '1rem',
      border: '2px solid #ff9800'
    }}>
      <div style={{ color: '#f57c00', fontWeight: 'bold', marginBottom: '0.5rem' }}>
        ⚠️ Database Setup Required
      </div>
      
      <div style={{ marginBottom: '1rem' }}>
        <div style={{ fontSize: '0.9em', color: '#666', marginBottom: '0.5rem' }}>
          Missing tables: <strong>{missingTables.join(', ')}</strong>
        </div>
        
        <div style={{ fontSize: '0.9em', marginBottom: '1rem' }}>
          To use the buddy system and other features, you need to run the database setup:
        </div>
        
        <ol style={{ fontSize: '0.9em', marginLeft: '1rem' }}>
          <li>Go to your <a href="https://supabase.com/dashboard" target="_blank" rel="noopener noreferrer" style={{ color: '#1976d2' }}>Supabase Dashboard</a></li>
          <li>Select your project</li>
          <li>Go to <strong>SQL Editor</strong> in the left sidebar</li>
          <li>Copy and paste the contents of <code>supabase-setup.sql</code> from your project</li>
          <li>Click <strong>"Run"</strong> to execute the SQL</li>
          <li>Come back here and click "Recheck Database"</li>
        </ol>
      </div>

      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button 
          onClick={checkTables}
          style={{ 
            padding: '0.5rem 1rem',
            background: '#ff9800',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          🔄 Recheck Database
        </button>
        
        <button 
          onClick={() => {
            navigator.clipboard.writeText(`
-- Copy this entire SQL script and run it in Supabase SQL Editor
-- This will create all necessary tables for the Study + Music app

${document.querySelector('script[type="application/sql"]')?.textContent || 'Check supabase-setup.sql file'}
            `.trim());
            alert('SQL script copied to clipboard! Paste it in Supabase SQL Editor.');
          }}
          style={{ 
            padding: '0.5rem 1rem',
            background: '#2196F3',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          📋 Copy SQL Setup
        </button>
      </div>

      {error && (
        <div style={{ 
          marginTop: '1rem', 
          padding: '0.5rem', 
          background: '#ffebee', 
          borderRadius: '4px',
          color: '#c62828',
          fontSize: '0.8em'
        }}>
          Error: {error}
        </div>
      )}
    </div>
  );
};
