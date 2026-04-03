import React, { useState, useEffect } from 'react';
import { useAuth, supabase } from '../../auth/AuthContext';
import { db, BuddyConnection } from '../../db/client';
import { SharedGoals } from './SharedGoals';

// Generate proper UUID v4
const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

interface UserProfile {
  id: string;
  display_name: string;
  email: string;
  photo_url?: string;
}

export const BuddySystem: React.FC = () => {
  const { user } = useAuth();
  const [searchEmail, setSearchEmail] = useState('');
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [buddyConnections, setBuddyConnections] = useState<BuddyConnection[]>([]);
  const [currentBuddy, setCurrentBuddy] = useState<UserProfile | null>(null);
  const [searching, setSearching] = useState(false);

  const loadBuddyConnections = async () => {
    if (!user) return;
    
    const connections = await db.buddyConnections
      .where('requesterId').equals(user.id)
      .or('receiverId').equals(user.id)
      .toArray();
    
    setBuddyConnections(connections);

    // Find current active buddy
    const activeBuddy = connections.find(conn => conn.status === 'accepted');
    if (activeBuddy) {
      const buddyId = activeBuddy.requesterId === user.id ? activeBuddy.receiverId : activeBuddy.requesterId;
      const { data: buddyProfile } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', buddyId)
        .single();
      
      if (buddyProfile) {
        setCurrentBuddy(buddyProfile);
      }
    }
  };

  useEffect(() => {
    loadBuddyConnections();
  }, [user]);

  const searchUsers = async () => {
    if (!searchEmail.trim() || !user) return;
    
    setSearching(true);
    try {
      console.log('Searching for users with email:', searchEmail.trim());
      const { data: users, error } = await supabase
        .from('user_profiles')
        .select('*')
        .ilike('email', `%${searchEmail.trim()}%`)
        .neq('id', user.id)
        .limit(5);
      
      console.log('Search results:', users);
      console.log('Search error:', error);
      
      if (error) {
        console.error('Search error:', error);
        alert(`Search failed: ${error.message}`);
        setSearchResults([]);
      } else {
        setSearchResults(users || []);
        if (!users || users.length === 0) {
          alert('No users found with that email. Make sure they have signed up to the app first.');
        }
      }
    } catch (error) {
      console.error('Search exception:', error);
      alert(`Search failed: ${error}`);
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const sendBuddyRequest = async (targetUserId: string) => {
    if (!user) return;

    // Check if connection already exists
    const existingConnection = buddyConnections.find(
      conn => 
        (conn.requesterId === user.id && conn.receiverId === targetUserId) ||
        (conn.requesterId === targetUserId && conn.receiverId === user.id)
    );

    if (existingConnection) {
      alert('Connection already exists with this user');
      return;
    }

    const connection: BuddyConnection = {
      id: generateUUID(),
      requesterId: user.id,
      receiverId: targetUserId,
      status: 'pending',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      dirty: 1
    };

    await db.buddyConnections.put(connection);
    
    // Also send to Supabase immediately
    await supabase.from('buddy_connections').insert({
      id: connection.id,
      requester_id: connection.requesterId,
      receiver_id: connection.receiverId,
      status: connection.status
    });

    loadBuddyConnections();
    setSearchResults([]);
    setSearchEmail('');
    alert('Buddy request sent!');
  };

  const respondToBuddyRequest = async (connectionId: string, response: 'accepted' | 'declined') => {
    await db.buddyConnections.update(connectionId, { 
      status: response, 
      updatedAt: Date.now(),
      dirty: 1 
    });

    // Update in Supabase
    await supabase
      .from('buddy_connections')
      .update({ status: response })
      .eq('id', connectionId);

    loadBuddyConnections();
    
    if (response === 'accepted') {
      alert('Buddy request accepted! You can now create shared goals together.');
    }
  };

  const pendingRequests = buddyConnections.filter(conn => 
    conn.status === 'pending' && conn.receiverId === user?.id
  );

  const sentRequests = buddyConnections.filter(conn => 
    conn.status === 'pending' && conn.requesterId === user?.id
  );

  return (
    <div style={{ marginBottom: '2rem' }}>
      <h3>🤝 Study Buddy System</h3>
      
      {/* Current Buddy */}
      {currentBuddy ? (
        <div style={{ 
          padding: '1rem', 
          background: '#e8f5e8', 
          borderRadius: '8px', 
          marginBottom: '1rem',
          display: 'flex',
          alignItems: 'center',
          gap: '1rem'
        }}>
          {currentBuddy.photo_url && (
            <img 
              src={currentBuddy.photo_url} 
              alt="Buddy" 
              style={{ width: '40px', height: '40px', borderRadius: '50%' }}
            />
          )}
          <div>
            <div style={{ fontWeight: 'bold', color: '#2e7d32' }}>
              📚 Study Buddy: {currentBuddy.display_name}
            </div>
            <div style={{ fontSize: '0.9em', color: '#666' }}>
              {currentBuddy.email}
            </div>
          </div>
        </div>
      ) : (
        <div style={{ 
          padding: '1rem', 
          background: '#fff3e0', 
          borderRadius: '8px', 
          marginBottom: '1rem',
          textAlign: 'center'
        }}>
          <div style={{ color: '#f57c00', marginBottom: '0.5rem' }}>
            🔍 No study buddy yet
          </div>
          <div style={{ fontSize: '0.9em', color: '#666' }}>
            Find a friend to share goals and stay accountable together!
          </div>
        </div>
      )}

      {/* Shared Goals Component */}
      <SharedGoals currentBuddyId={currentBuddy?.id} />

      {/* Pending Requests */}
      {pendingRequests.length > 0 && (
        <div style={{ marginBottom: '1rem' }}>
          <h4>📨 Buddy Requests</h4>
          {pendingRequests.map(request => (
            <div key={request.id} style={{ 
              padding: '0.75rem', 
              background: '#e3f2fd', 
              borderRadius: '8px', 
              marginBottom: '0.5rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <div>
                <div style={{ fontWeight: '500' }}>Buddy request received</div>
                <div style={{ fontSize: '0.8em', color: '#666' }}>
                  ID: {request.requesterId}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button 
                  onClick={() => respondToBuddyRequest(request.id, 'accepted')}
                  style={{ 
                    padding: '0.25rem 0.75rem', 
                    backgroundColor: '#4CAF50', 
                    color: 'white', 
                    border: 'none', 
                    borderRadius: '4px',
                    cursor: 'pointer'
                  }}
                >
                  ✅ Accept
                </button>
                <button 
                  onClick={() => respondToBuddyRequest(request.id, 'declined')}
                  style={{ 
                    padding: '0.25rem 0.75rem', 
                    backgroundColor: '#f44336', 
                    color: 'white', 
                    border: 'none', 
                    borderRadius: '4px',
                    cursor: 'pointer'
                  }}
                >
                  ❌ Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Sent Requests */}
      {sentRequests.length > 0 && (
        <div style={{ marginBottom: '1rem' }}>
          <h4>⏳ Pending Requests</h4>
          {sentRequests.map(request => (
            <div key={request.id} style={{ 
              padding: '0.75rem', 
              background: '#fff3e0', 
              borderRadius: '8px', 
              marginBottom: '0.5rem'
            }}>
              <div style={{ fontSize: '0.9em' }}>
                Waiting for response from: {request.receiverId}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Search for Buddies */}
      {!currentBuddy && (
        <div style={{ 
          padding: '1rem', 
          background: '#f8f9fa', 
          borderRadius: '8px' 
        }}>
          <h4>🔍 Find Study Buddy</h4>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
            <input
              type="email"
              value={searchEmail}
              onChange={e => setSearchEmail(e.target.value)}
              placeholder="Enter friend's email address"
              style={{ 
                flex: 1, 
                padding: '0.5rem', 
                border: '1px solid #ddd',
                borderRadius: '4px'
              }}
              onKeyDown={e => e.key === 'Enter' && searchUsers()}
            />
            <button 
              onClick={searchUsers}
              disabled={searching || !searchEmail.trim()}
              style={{ 
                padding: '0.5rem 1rem',
                backgroundColor: searching ? '#ccc' : '#007bff',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: searching ? 'not-allowed' : 'pointer'
              }}
            >
              {searching ? '🔍' : 'Search'}
            </button>
          </div>

          {/* Search Results */}
          {searchResults.length > 0 && (
            <div>
              <div style={{ fontSize: '0.9em', color: '#666', marginBottom: '0.5rem' }}>
                Found {searchResults.length} user(s):
              </div>
              {searchResults.map(user => (
                <div key={user.id} style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center',
                  padding: '0.5rem',
                  background: 'white',
                  border: '1px solid #eee',
                  borderRadius: '4px',
                  marginBottom: '0.5rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {user.photo_url && (
                      <img 
                        src={user.photo_url} 
                        alt="User" 
                        style={{ width: '30px', height: '30px', borderRadius: '50%' }}
                      />
                    )}
                    <div>
                      <div style={{ fontWeight: '500' }}>{user.display_name}</div>
                      <div style={{ fontSize: '0.8em', color: '#666' }}>{user.email}</div>
                    </div>
                  </div>
                  <button 
                    onClick={() => sendBuddyRequest(user.id)}
                    style={{ 
                      padding: '0.25rem 0.75rem',
                      backgroundColor: '#4CAF50',
                      color: 'white',
                      border: 'none',
                      borderRadius: '4px',
                      cursor: 'pointer'
                    }}
                  >
                    🤝 Send Request
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
