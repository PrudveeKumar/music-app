import React from 'react';
import { useAuth } from '../auth/AuthContext';
import { GoalsList } from './goals/GoalsList';
import { SyncButton } from './sync/SyncButton';
import { DebugPanel } from './debug/DebugPanel';
import { DatabaseSetup } from './debug/DatabaseSetup';
import { TaskLogger } from './tasks/TaskLogger';
import { BuddySystem } from './buddy/BuddySystem';

export function Dashboard() {
  const { user } = useAuth();
  return (
    <div>
      <h2>Dashboard</h2>
      <p>Welcome {user?.user_metadata?.full_name || user?.email}</p>
      <DatabaseSetup />
      <SyncButton />
      <BuddySystem />
      <TaskLogger />
      <GoalsList />
      <DebugPanel />
    </div>
  );
}
