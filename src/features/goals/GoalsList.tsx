import React, { useEffect, useState } from 'react';
import { db, Goal } from '../../db/client';
import { useAuth } from '../../auth/AuthContext';

// Generate proper UUID v4
const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

export const GoalsList: React.FC = () => {
  const { user } = useAuth();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [title, setTitle] = useState('');

  const loadGoals = async () => {
    if (!user) return;
    const data = await db.goals.where('uid').equals(user.id).toArray();
    setGoals(data);
  };

  useEffect(() => {
    loadGoals();
  }, [user]);

  // Refresh goals periodically to catch sync updates
  useEffect(() => {
    const interval = setInterval(loadGoals, 5000); // Refresh every 5 seconds
    return () => clearInterval(interval);
  }, [user]);

  const addGoal = async () => {
    if (!user || !title.trim()) return;
    const goal: Goal = {
      id: generateUUID(),
      uid: user.id,
      title: title.trim(),
      period: 'day',
      target: 1,
      progress: 0,
      status: 'pending',
      updatedAt: Date.now(),
      dirty: 1
    };
    await db.goals.put(goal);
    setTitle(''); // Clear input
    loadGoals(); // Refresh list
  };

  const toggleGoal = async (goal: Goal) => {
    if (!user) return;
    const newStatus: 'pending' | 'complete' = goal.status === 'pending' ? 'complete' : 'pending';
    const updated: Goal = { ...goal, status: newStatus, updatedAt: Date.now(), dirty: 1 };
    await db.goals.put(updated);
    loadGoals(); // Refresh list
  };

  return (
    <div>
      <h3>Daily Goals ({goals.filter(g => g.status === 'complete').length}/{goals.length})</h3>
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
        <input 
          value={title} 
          onChange={e => setTitle(e.target.value)} 
          placeholder="New daily goal"
          onKeyDown={e => e.key === 'Enter' && addGoal()}
          style={{ flex: 1, padding: '0.5rem' }}
        />
        <button onClick={addGoal} disabled={!title.trim()}>Add Goal</button>
      </div>
      {goals.length === 0 ? (
        <p style={{ color: '#666', fontStyle: 'italic' }}>No goals yet. Add one above!</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {goals.map(g => (
            <li key={g.id} style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '0.5rem',
              padding: '0.5rem',
              background: g.status === 'complete' ? '#f0fff0' : '#fff5f5',
              border: '1px solid #ddd',
              borderRadius: '4px',
              marginBottom: '0.5rem'
            }}>
              <input 
                type="checkbox" 
                checked={g.status === 'complete'}
                onChange={() => toggleGoal(g)}
              />
              <span style={{ 
                flex: 1,
                textDecoration: g.status === 'complete' ? 'line-through' : 'none',
                color: g.status === 'complete' ? '#666' : '#000'
              }}>
                {g.title}
              </span>
              <span style={{ fontSize: '0.8em', color: '#888' }}>
                {g.dirty ? '🔄 Local' : '✅ Synced'}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div style={{ fontSize: '0.9em', color: '#666', marginTop: '1rem' }}>
        💡 Goals are stored offline. Sync coming soon!
      </div>
    </div>
  );
};
