import React, { useState, useEffect } from 'react';
import { useAuth, supabase } from '../../auth/AuthContext';
import { db, Goal, SharedStreak } from '../../db/client';

// Generate proper UUID v4
const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

interface SharedGoalsProps {
  currentBuddyId?: string;
}

export const SharedGoals: React.FC<SharedGoalsProps> = ({ currentBuddyId }) => {
  const { user } = useAuth();
  const [sharedStreaks, setSharedStreaks] = useState<SharedStreak[]>([]);
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [loading, setLoading] = useState(false);

  const loadSharedStreaks = async () => {
    if (!user || !currentBuddyId) return;
    
    const streaks = await db.sharedStreaks
      .where('user1Id').equals(user.id)
      .or('user2Id').equals(user.id)
      .toArray();
    
    setSharedStreaks(streaks);
  };

  useEffect(() => {
    loadSharedStreaks();
  }, [user, currentBuddyId]);

  const createSharedGoal = async () => {
    if (!newGoalTitle.trim() || !user || !currentBuddyId || loading) return;
    
    setLoading(true);
    try {
      // Create the goal for the current user
      const goalId = generateUUID();
      const myGoal: Goal = {
        id: goalId,
        uid: user.id,
        title: newGoalTitle.trim(),
        period: 'day',
        target: 1,
        progress: 0,
        status: 'pending',
        updatedAt: Date.now(),
        dirty: 1
      };
      
      await db.goals.put(myGoal);

      // Create the shared streak
      const sharedStreak: SharedStreak = {
        id: generateUUID(),
        user1Id: user.id,
        user2Id: currentBuddyId,
        goalTitle: newGoalTitle.trim(),
        user1Progress: 0,
        user2Progress: 0,
        currentStreak: 0,
        longestStreak: 0,
        lastCompletedDate: undefined,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        dirty: 1
      };

      await db.sharedStreaks.put(sharedStreak);

      // Sync to Supabase immediately
      await supabase.from('goals').upsert({
        id: myGoal.id,
        uid: myGoal.uid,
        title: myGoal.title,
        period: myGoal.period,
        target: myGoal.target,
        progress: myGoal.progress,
        status: myGoal.status
      });

      await supabase.from('shared_streaks').upsert({
        id: sharedStreak.id,
        user1_id: sharedStreak.user1Id,
        user2_id: sharedStreak.user2Id,
        goal_title: sharedStreak.goalTitle,
        user1_progress: sharedStreak.user1Progress,
        user2_progress: sharedStreak.user2Progress,
        current_streak: sharedStreak.currentStreak,
        longest_streak: sharedStreak.longestStreak,
        last_completed_date: sharedStreak.lastCompletedDate,
        created_at: new Date(sharedStreak.createdAt).toISOString(),
        updated_at: new Date(sharedStreak.updatedAt).toISOString()
      });

      setNewGoalTitle('');
      loadSharedStreaks();
    } catch (error) {
      console.error('Error creating shared goal:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateSharedProgress = async (streakId: string, completed: boolean) => {
    if (!user) return;

    try {
      const streak = sharedStreaks.find(s => s.id === streakId);
      if (!streak) return;

      const isUser1 = streak.user1Id === user.id;
      const currentProgress = isUser1 ? streak.user1Progress : streak.user2Progress;
      const newProgress = completed ? 1 : 0;

      const updates: Partial<SharedStreak> = {
        updatedAt: Date.now(),
        dirty: 1
      };

      if (isUser1) {
        updates.user1Progress = newProgress;
      } else {
        updates.user2Progress = newProgress;
      }

      // Calculate streak
      const otherUserProgress = isUser1 ? streak.user2Progress : streak.user1Progress;
      if (newProgress === 1 && otherUserProgress === 1) {
        // Both completed today
        updates.currentStreak = streak.currentStreak + 1;
        updates.longestStreak = Math.max(streak.longestStreak, updates.currentStreak);
      } else if (newProgress === 0) {
        // User broke the streak
        updates.currentStreak = 0;
      }

      await db.sharedStreaks.update(streakId, updates);

      // Update corresponding goal
      const myGoals = await db.goals.where('uid').equals(user.id).toArray();
      const correspondingGoal = myGoals.find(g => g.title === streak.goalTitle && g.period === 'day');
      if (correspondingGoal) {
        await db.goals.update(correspondingGoal.id, { 
          progress: newProgress, 
          status: newProgress === 1 ? 'complete' : 'pending',
          updatedAt: Date.now(),
          dirty: 1 
        });
      }

      loadSharedStreaks();
    } catch (error) {
      console.error('Error updating shared progress:', error);
    }
  };

  if (!currentBuddyId) {
    return (
      <div style={{ 
        padding: '1rem', 
        background: '#fff3e0', 
        borderRadius: '8px', 
        textAlign: 'center' 
      }}>
        <div style={{ color: '#f57c00', marginBottom: '0.5rem' }}>
          🎯 Shared Goals
        </div>
        <div style={{ fontSize: '0.9em', color: '#666' }}>
          Connect with a study buddy to start sharing goals and tracking streaks together!
        </div>
      </div>
    );
  }

  return (
    <div style={{ marginBottom: '2rem' }}>
      <h3>🎯 Shared Goals & Streaks</h3>
      
      {/* Create New Shared Goal */}
      <div style={{ 
        padding: '1rem', 
        background: '#f8f9fa', 
        borderRadius: '8px',
        marginBottom: '1rem'
      }}>
        <h4>Create Shared Goal</h4>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <input
            type="text"
            value={newGoalTitle}
            onChange={e => setNewGoalTitle(e.target.value)}
            placeholder="Enter shared goal (e.g., Study for 2 hours)"
            style={{ 
              flex: 1, 
              padding: '0.5rem', 
              border: '1px solid #ddd',
              borderRadius: '4px'
            }}
            onKeyDown={e => e.key === 'Enter' && createSharedGoal()}
          />
          <button 
            onClick={createSharedGoal}
            disabled={loading || !newGoalTitle.trim()}
            style={{ 
              padding: '0.5rem 1rem',
              backgroundColor: loading ? '#ccc' : '#4CAF50',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: loading ? 'not-allowed' : 'pointer'
            }}
          >
            {loading ? '📝' : '+ Add'}
          </button>
        </div>
        <div style={{ fontSize: '0.8em', color: '#666', marginTop: '0.5rem' }}>
          This will create a daily goal that you and your buddy can complete together.
        </div>
      </div>

      {/* Shared Streaks */}
      <div>
        {sharedStreaks.length === 0 ? (
          <div style={{ 
            padding: '1rem', 
            background: '#e3f2fd', 
            borderRadius: '8px', 
            textAlign: 'center' 
          }}>
            <div style={{ color: '#1976d2', marginBottom: '0.5rem' }}>
              🚀 No shared goals yet
            </div>
            <div style={{ fontSize: '0.9em', color: '#666' }}>
              Create your first shared goal to start building accountability streaks together!
            </div>
          </div>
        ) : (
          sharedStreaks.map(streak => {
          if (!user) return null;
          
          const isUser1 = streak.user1Id === user.id;
            const myProgress = isUser1 ? streak.user1Progress : streak.user2Progress;
            const buddyProgress = isUser1 ? streak.user2Progress : streak.user1Progress;
            const myCompleted = myProgress === 1;
            const buddyCompleted = buddyProgress === 1;

            return (
              <div 
                key={streak.id} 
                style={{ 
                  padding: '1rem', 
                  background: 'white',
                  border: '2px solid #e0e0e0',
                  borderRadius: '8px',
                  marginBottom: '1rem'
                }}
              >
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '0.5rem'
                }}>
                  <h4 style={{ margin: 0 }}>{streak.goalTitle}</h4>
                  <div style={{ 
                    fontSize: '1.2em',
                    color: streak.currentStreak > 0 ? '#4CAF50' : '#666'
                  }}>
                    🔥 {streak.currentStreak}
                  </div>
                </div>

                <div style={{ 
                  display: 'grid', 
                  gridTemplateColumns: '1fr 1fr',
                  gap: '1rem',
                  marginBottom: '1rem'
                }}>
                  <div style={{ 
                    padding: '0.75rem',
                    background: myCompleted ? '#e8f5e8' : '#fff3e0',
                    borderRadius: '6px',
                    textAlign: 'center'
                  }}>
                    <div style={{ fontWeight: 'bold' }}>You</div>
                    <div style={{ fontSize: '1.5em', margin: '0.25rem 0' }}>
                      {myCompleted ? '✅' : '⏳'}
                    </div>
                    <button
                      onClick={() => updateSharedProgress(streak.id, !myCompleted)}
                      style={{
                        padding: '0.25rem 0.75rem',
                        backgroundColor: myCompleted ? '#f44336' : '#4CAF50',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontSize: '0.8em'
                      }}
                    >
                      {myCompleted ? 'Undo' : 'Complete'}
                    </button>
                  </div>

                  <div style={{ 
                    padding: '0.75rem',
                    background: buddyCompleted ? '#e8f5e8' : '#fff3e0',
                    borderRadius: '6px',
                    textAlign: 'center'
                  }}>
                    <div style={{ fontWeight: 'bold' }}>Buddy</div>
                    <div style={{ fontSize: '1.5em', margin: '0.25rem 0' }}>
                      {buddyCompleted ? '✅' : '⏳'}
                    </div>
                    <div style={{ fontSize: '0.8em', color: '#666' }}>
                      {buddyCompleted ? 'Completed!' : 'Waiting...'}
                    </div>
                  </div>
                </div>

                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between',
                  fontSize: '0.8em',
                  color: '#666'
                }}>
                  <span>Current Streak: {streak.currentStreak} days</span>
                  <span>Best Streak: {streak.longestStreak} days</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
