import React, { useState, useEffect } from 'react';
import { db, TaskEntry } from '../../db/client';
import { useAuth } from '../../auth/AuthContext';

// Generate proper UUID v4
const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

const CATEGORIES = [
  'Study', 'Code', 'Research', 'Reading', 'Practice', 
  'Meeting', 'Break', 'Planning', 'Review', 'Other'
];

const CATEGORY_COLORS: Record<string, string> = {
  Study: '#4CAF50',
  Code: '#2196F3', 
  Research: '#FF9800',
  Reading: '#9C27B0',
  Practice: '#F44336',
  Meeting: '#607D8B',
  Break: '#795548',
  Planning: '#3F51B5',
  Review: '#009688',
  Other: '#757575'
};

export const TaskLogger: React.FC = () => {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<TaskEntry[]>([]);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Study');
  const [isActive, setIsActive] = useState(false);
  const [startTime, setStartTime] = useState<number | null>(null);

  const loadTasks = async () => {
    if (!user) return;
    
    // Get tasks from last 24 hours
    const yesterday = Date.now() - (24 * 60 * 60 * 1000);
    const recentTasks = await db.tasks
      .where('uid').equals(user.id)
      .and(task => task.startedAt >= yesterday)
      .reverse()
      .sortBy('startedAt');
    
    setTasks(recentTasks);
  };

  useEffect(() => {
    loadTasks();
  }, [user]);

  // Refresh tasks every 30 seconds
  useEffect(() => {
    const interval = setInterval(loadTasks, 30000);
    return () => clearInterval(interval);
  }, [user]);

  const startTask = () => {
    if (!description.trim()) return;
    setIsActive(true);
    setStartTime(Date.now());
  };

  const stopTask = async () => {
    if (!user || !startTime || !description.trim()) return;
    
    const endTime = Date.now();
    const duration = Math.round((endTime - startTime) / (1000 * 60)); // minutes
    
    const task: TaskEntry = {
      id: generateUUID(),
      uid: user.id,
      description: description.trim(),
      category,
      startedAt: startTime,
      endedAt: endTime,
      duration: Math.max(1, duration), // At least 1 minute
      updatedAt: Date.now(),
      dirty: 1
    };
    
    await db.tasks.put(task);
    
    // Reset form
    setIsActive(false);
    setStartTime(null);
    setDescription('');
    setCategory('Study');
    
    loadTasks();
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true
    });
  };

  const formatDuration = (minutes: number) => {
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  const getCurrentDuration = () => {
    if (!startTime) return 0;
    return Math.round((Date.now() - startTime) / (1000 * 60));
  };

  const getTotalTime = () => {
    return tasks.reduce((total, task) => total + task.duration, 0);
  };

  return (
    <div style={{ marginBottom: '2rem' }}>
      <h3>24-Hour Activity Log</h3>
      
      {/* Stats Summary */}
      <div style={{ 
        display: 'flex', 
        gap: '1rem', 
        marginBottom: '1rem',
        flexWrap: 'wrap'
      }}>
        <div style={{ 
          padding: '0.5rem 1rem', 
          background: '#e3f2fd', 
          borderRadius: '8px',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '1.5em', fontWeight: 'bold', color: '#1976d2' }}>
            {tasks.length}
          </div>
          <div style={{ fontSize: '0.8em', color: '#666' }}>Tasks</div>
        </div>
        <div style={{ 
          padding: '0.5rem 1rem', 
          background: '#f3e5f5', 
          borderRadius: '8px',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '1.5em', fontWeight: 'bold', color: '#7b1fa2' }}>
            {formatDuration(getTotalTime())}
          </div>
          <div style={{ fontSize: '0.8em', color: '#666' }}>Total Time</div>
        </div>
      </div>

      {/* Task Entry Form */}
      <div style={{ 
        padding: '1rem', 
        background: '#f8f9fa', 
        borderRadius: '8px', 
        marginBottom: '1rem' 
      }}>
        {!isActive ? (
          <>
            <div style={{ marginBottom: '0.5rem' }}>
              <input
                type="text"
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="What are you working on?"
                style={{ 
                  width: '100%', 
                  padding: '0.5rem', 
                  marginBottom: '0.5rem',
                  border: '1px solid #ddd',
                  borderRadius: '4px'
                }}
                onKeyDown={e => e.key === 'Enter' && description.trim() && startTask()}
              />
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <select 
                value={category} 
                onChange={e => setCategory(e.target.value)}
                style={{ 
                  padding: '0.5rem', 
                  border: '1px solid #ddd',
                  borderRadius: '4px'
                }}
              >
                {CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
              <button 
                onClick={startTask}
                disabled={!description.trim()}
                style={{ 
                  padding: '0.5rem 1rem',
                  backgroundColor: description.trim() ? '#4CAF50' : '#ccc',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: description.trim() ? 'pointer' : 'not-allowed'
                }}
              >
                ▶️ Start Task
              </button>
            </div>
          </>
        ) : (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '1.1em', marginBottom: '0.5rem' }}>
              <strong>🔥 Working on:</strong> {description}
            </div>
            <div style={{ 
              fontSize: '1.5em', 
              fontWeight: 'bold', 
              color: '#4CAF50',
              marginBottom: '1rem'
            }}>
              {formatDuration(getCurrentDuration())}
            </div>
            <button 
              onClick={stopTask}
              style={{ 
                padding: '0.5rem 1.5rem',
                backgroundColor: '#f44336',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              ⏹️ Stop & Log
            </button>
          </div>
        )}
      </div>

      {/* Task List */}
      <div>
        {tasks.length === 0 ? (
          <p style={{ color: '#666', fontStyle: 'italic', textAlign: 'center' }}>
            No tasks logged in the last 24 hours. Start your first task above!
          </p>
        ) : (
          <div>
            <h4>Recent Activity</h4>
            {tasks.map(task => (
              <div key={task.id} style={{ 
                display: 'flex',
                alignItems: 'center',
                gap: '1rem',
                padding: '0.75rem',
                background: 'white',
                border: '1px solid #eee',
                borderRadius: '8px',
                marginBottom: '0.5rem'
              }}>
                <div style={{
                  width: '12px',
                  height: '12px',
                  borderRadius: '50%',
                  backgroundColor: CATEGORY_COLORS[task.category] || '#757575',
                  flexShrink: 0
                }} />
                
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: '500' }}>{task.description}</div>
                  <div style={{ fontSize: '0.85em', color: '#666' }}>
                    {task.category} • {formatTime(task.startedAt)} - {formatTime(task.endedAt)}
                  </div>
                </div>
                
                <div style={{ 
                  fontSize: '0.9em', 
                  fontWeight: '500',
                  color: '#555',
                  minWidth: '50px',
                  textAlign: 'right'
                }}>
                  {formatDuration(task.duration)}
                </div>
                
                <div style={{ fontSize: '0.8em', color: '#888' }}>
                  {task.dirty ? '🔄' : '✅'}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
