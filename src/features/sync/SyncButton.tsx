import React, { useState } from 'react';
import { syncService, SyncResult } from '../../services/SyncService';
import { useAuth } from '../../auth/AuthContext';

export const SyncButton: React.FC = () => {
  const { user } = useAuth();
  const [syncing, setSyncing] = useState(false);
  const [lastResult, setLastResult] = useState<SyncResult | null>(null);
  const [isOnline, setIsOnline] = useState<boolean | null>(null);

  React.useEffect(() => {
    const checkOnline = async () => {
      const online = await syncService.isOnline();
      setIsOnline(online);
    };
    checkOnline();
    
    // Check online status every 30 seconds
    const interval = setInterval(checkOnline, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleSync = async () => {
    if (!user || syncing) return;
    
    setSyncing(true);
    console.log('Manual sync triggered for user:', user.id);
    
    try {
      const result = await syncService.syncGoals(user.id);
      setLastResult(result);
      
      if (result.success) {
        console.log('Sync completed successfully');
        // Refresh the goals list
        setTimeout(() => window.location.reload(), 500);
      } else {
        console.error('Sync failed with errors:', result.errors);
      }
    } catch (error) {
      console.error('Sync exception:', error);
      setLastResult({
        success: false,
        pushed: 0,
        pulled: 0,
        errors: [`Sync error: ${error}`]
      });
    } finally {
      setSyncing(false);
    }
  };

  const getStatusColor = () => {
    if (isOnline === null) return '#888';
    return isOnline ? '#4CAF50' : '#f44336';
  };

  const getStatusText = () => {
    if (isOnline === null) return 'Checking...';
    return isOnline ? 'Online' : 'Offline';
  };

  return (
    <div style={{ 
      padding: '1rem', 
      background: '#f8f9fa', 
      borderRadius: '8px', 
      marginBottom: '1rem' 
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            backgroundColor: getStatusColor()
          }} />
          <span style={{ fontSize: '0.9em', color: '#666' }}>
            {getStatusText()}
          </span>
        </div>
        
        <button 
          onClick={handleSync}
          disabled={syncing || !isOnline}
          style={{ 
            padding: '0.5rem 1rem',
            backgroundColor: syncing ? '#ccc' : '#007bff',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: syncing || !isOnline ? 'not-allowed' : 'pointer'
          }}
        >
          {syncing ? '🔄 Syncing...' : '🔄 Sync Now'}
        </button>
      </div>

      {lastResult && (
        <div style={{ fontSize: '0.85em' }}>
          {lastResult.success ? (
            <div style={{ color: '#4CAF50' }}>
              ✅ Sync complete: {lastResult.pushed + lastResult.tasksPushed} pushed, {lastResult.pulled + lastResult.tasksPulled} pulled
              {(lastResult.pushed > 0 || lastResult.pulled > 0) && <span> (goals: {lastResult.pushed}↑ {lastResult.pulled}↓)</span>}
              {(lastResult.tasksPushed > 0 || lastResult.tasksPulled > 0) && <span> (tasks: {lastResult.tasksPushed}↑ {lastResult.tasksPulled}↓)</span>}
            </div>
          ) : (
            <div style={{ color: '#f44336' }}>
              ❌ Sync failed: {lastResult.errors.join(', ')}
            </div>
          )}
        </div>
      )}
      
      <div style={{ fontSize: '0.8em', color: '#888', marginTop: '0.5rem' }}>
        💡 Auto-sync on app focus • Manual sync when online
      </div>
    </div>
  );
};
