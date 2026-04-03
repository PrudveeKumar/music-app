import React, { useState, useEffect } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { db } from '../../db/client';
import { supabase } from '../../auth/AuthContext';
import { migrateInvalidGoalIds } from '../../services/Migration';

export const DebugPanel: React.FC = () => {
  const { user } = useAuth();
  const [localGoals, setLocalGoals] = useState<any[]>([]);
  const [localTasks, setLocalTasks] = useState<any[]>([]);
  const [localBuddyConnections, setLocalBuddyConnections] = useState<any[]>([]);
  const [localSharedStreaks, setLocalSharedStreaks] = useState<any[]>([]);
  const [remoteGoals, setRemoteGoals] = useState<any[]>([]);
  const [remoteTasks, setRemoteTasks] = useState<any[]>([]);
  const [remoteBuddyConnections, setRemoteBuddyConnections] = useState<any[]>([]);
  const [remoteSharedStreaks, setRemoteSharedStreaks] = useState<any[]>([]);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [expanded, setExpanded] = useState(false);
  const [migrating, setMigrating] = useState(false);

  const handleMigration = async () => {
    if (!user || migrating) return;
    setMigrating(true);
    try {
      await migrateInvalidGoalIds(user.id);
      // Reload data after migration
      loadDebugData();
    } catch (error) {
      console.error('Migration error:', error);
    } finally {
      setMigrating(false);
    }
  };

  const loadDebugData = async () => {
    if (!user) return;
    try {
      // Load local goals
      const local = await db.goals.where('uid').equals(user.id).toArray();
      setLocalGoals(local);

      // Load local tasks
      const localTaskData = await db.tasks.where('uid').equals(user.id).toArray();
      setLocalTasks(localTaskData);

      // Load local buddy connections
      const localBuddyData = await db.buddyConnections
        .where('requesterId').equals(user.id)
        .or('receiverId').equals(user.id)
        .toArray();
      setLocalBuddyConnections(localBuddyData);

      // Load local shared streaks
      const localStreakData = await db.sharedStreaks
        .where('user1Id').equals(user.id)
        .or('user2Id').equals(user.id)
        .toArray();
      setLocalSharedStreaks(localStreakData);

      // Load remote goals
      const { data: remote } = await supabase
        .from('goals')
        .select('*')
        .eq('uid', user.id);
      setRemoteGoals(remote || []);

      // Load remote tasks
      const { data: remoteTaskData } = await supabase
        .from('tasks')
        .select('*')
        .eq('uid', user.id);
      setRemoteTasks(remoteTaskData || []);

      // Load remote buddy connections
      const { data: remoteBuddyData } = await supabase
        .from('buddy_connections')
        .select('*')
        .or(`requester_id.eq.${user.id},receiver_id.eq.${user.id}`);
      setRemoteBuddyConnections(remoteBuddyData || []);

      // Load remote shared streaks
      const { data: remoteStreakData } = await supabase
        .from('shared_streaks')
        .select('*')
        .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`);
      setRemoteSharedStreaks(remoteStreakData || []);

      // Load user profile
      const { data: profile } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      setUserProfile(profile);
    } catch (error) {
      console.error('Debug load error:', error);
    }
  };

  useEffect(() => {
    loadDebugData();
  }, [user]);

  if (!expanded) {
    return (
      <div style={{ position: 'fixed', bottom: '10px', right: '10px' }}>
        <button onClick={() => setExpanded(true)} style={{ 
          padding: '0.5rem', 
          background: '#007bff', 
          color: 'white', 
          border: 'none', 
          borderRadius: '4px' 
        }}>
          🔧 Debug
        </button>
      </div>
    );
  }

  return (
    <div style={{ 
      position: 'fixed', 
      bottom: '10px', 
      right: '10px', 
      width: '400px', 
      maxHeight: '400px',
      overflow: 'auto',
      background: 'white', 
      border: '1px solid #ccc', 
      borderRadius: '8px', 
      padding: '1rem',
      fontSize: '0.85em',
      boxShadow: '0 4px 8px rgba(0,0,0,0.1)'
    }}>
      <div style={{ display: 'flex', justifyContent: 'between', alignItems: 'center', marginBottom: '1rem' }}>
        <h4 style={{ margin: 0 }}>Debug Panel</h4>
        <button onClick={() => setExpanded(false)} style={{ 
          background: 'none', 
          border: 'none', 
          fontSize: '1.2em', 
          cursor: 'pointer' 
        }}>×</button>
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <strong>User ID:</strong> {user?.id}
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <button 
          onClick={handleMigration}
          disabled={migrating}
          style={{ 
            padding: '0.5rem 1rem',
            backgroundColor: migrating ? '#ccc' : '#ff6b35',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: migrating ? 'not-allowed' : 'pointer',
            width: '100%'
          }}
        >
          {migrating ? '⏳ Migrating...' : '🔧 Fix Invalid Goal IDs'}
        </button>
        <div style={{ fontSize: '0.8em', color: '#666', marginTop: '0.25rem' }}>
          Run this if you see UUID errors during sync
        </div>
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <strong>User Profile:</strong>
        <pre style={{ fontSize: '0.8em', background: '#f5f5f5', padding: '0.5rem' }}>
          {JSON.stringify(userProfile, null, 2)}
        </pre>
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <strong>Local Goals ({localGoals.length}):</strong>
        {localGoals.map(goal => (
          <div key={goal.id} style={{ margin: '0.25rem 0', padding: '0.25rem', background: '#e7f3ff' }}>
            <div>{goal.title} - {goal.status} {goal.dirty ? '(dirty)' : '(clean)'}
            </div>
            <div style={{ fontSize: '0.7em', color: '#666' }}>ID: {goal.id}</div>
          </div>
        ))}
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <strong>Local Tasks ({localTasks.length}):</strong>
        {localTasks.slice(0, 3).map(task => (
          <div key={task.id} style={{ margin: '0.25rem 0', padding: '0.25rem', background: '#fff3e0' }}>
            <div>{task.description} - {task.category} {task.dirty ? '(dirty)' : '(clean)'}
            </div>
            <div style={{ fontSize: '0.7em', color: '#666' }}>
              {task.duration}min • ID: {task.id}
            </div>
          </div>
        ))}
        {localTasks.length > 3 && <div style={{ fontSize: '0.8em', color: '#666' }}>...and {localTasks.length - 3} more</div>}
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <strong>Remote Tasks ({remoteTasks.length}):</strong>
        {remoteTasks.slice(0, 3).map(task => (
          <div key={task.id} style={{ margin: '0.25rem 0', padding: '0.25rem', background: '#e8f5e8' }}>
            <div>{task.description} - {task.category}</div>
            <div style={{ fontSize: '0.7em', color: '#666' }}>
              {task.duration}min
            </div>
          </div>
        ))}
        {remoteTasks.length > 3 && <div style={{ fontSize: '0.8em', color: '#666' }}>...and {remoteTasks.length - 3} more</div>}
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <strong>Local Buddy Connections ({localBuddyConnections.length}):</strong>
        {localBuddyConnections.map(conn => (
          <div key={conn.id} style={{ margin: '0.25rem 0', padding: '0.25rem', background: '#fff3e0' }}>
            <div>{conn.status} - {conn.requesterId === user?.id ? 'Sent' : 'Received'} {conn.dirty ? '(dirty)' : '(clean)'}</div>
            <div style={{ fontSize: '0.7em', color: '#666' }}>
              From: {conn.requesterId} → To: {conn.receiverId}
            </div>
          </div>
        ))}
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <strong>Remote Buddy Connections ({remoteBuddyConnections.length}):</strong>
        {remoteBuddyConnections.map(conn => (
          <div key={conn.id} style={{ margin: '0.25rem 0', padding: '0.25rem', background: '#e8f5e8' }}>
            <div>{conn.status} - {conn.requester_id === user?.id ? 'Sent' : 'Received'}</div>
            <div style={{ fontSize: '0.7em', color: '#666' }}>
              From: {conn.requester_id} → To: {conn.receiver_id}
            </div>
          </div>
        ))}
      </div>

      <div>
        <strong>Remote Goals ({remoteGoals.length}):</strong>
        {remoteGoals.map(goal => (
          <div key={goal.id} style={{ margin: '0.25rem 0', padding: '0.25rem', background: '#f0fff0' }}>
            {goal.title} - {goal.status}
          </div>
        ))}
      </div>
    </div>
  );
};
