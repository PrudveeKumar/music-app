import React, { useState, useEffect } from 'react';
import { supabase } from '../../auth/AuthContext';

export const DatabaseDebug: React.FC = () => {
  const [profiles, setProfiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const loadProfiles = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*');
      
      if (error) {
        console.error('Error loading profiles:', error);
      } else {
        console.log('Loaded profiles:', data);
        setProfiles(data || []);
      }
    } catch (error) {
      console.error('Exception loading profiles:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfiles();
  }, []);

  return (
    <div style={{ 
      position: 'fixed', 
      top: '10px', 
      right: '10px', 
      background: 'white', 
      border: '1px solid #ccc', 
      padding: '10px',
      maxWidth: '300px',
      zIndex: 1000
    }}>
      <h4>Database Debug</h4>
      <button onClick={loadProfiles} disabled={loading}>
        {loading ? 'Loading...' : 'Refresh Profiles'}
      </button>
      <div>
        <strong>User Profiles ({profiles.length}):</strong>
        {profiles.map((profile, i) => (
          <div key={i} style={{ fontSize: '12px', margin: '5px 0' }}>
            {profile.email} - {profile.display_name}
          </div>
        ))}
      </div>
    </div>
  );
};
