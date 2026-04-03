import { useEffect } from 'react';
import { useAuth } from '../auth/AuthContext';
import { syncService } from '../services/SyncService';

export const useAutoSync = () => {
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;

    const handleFocus = async () => {
      try {
        const isOnline = await syncService.isOnline();
        if (isOnline) {
          console.log('App focused - syncing...');
          await syncService.syncGoals(user.id);
          // Optionally trigger a UI refresh here
        }
      } catch (error) {
        console.warn('Auto-sync failed:', error);
      }
    };

    const handleOnline = () => {
      console.log('Connection restored - syncing...');
      handleFocus();
    };

    // Auto-sync on window focus
    window.addEventListener('focus', handleFocus);
    
    // Auto-sync when connection is restored
    window.addEventListener('online', handleOnline);

    // Initial sync
    const timer = setTimeout(handleFocus, 1000);

    return () => {
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('online', handleOnline);
      clearTimeout(timer);
    };
  }, [user]);
};
