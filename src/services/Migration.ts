import { db, Goal } from '../db/client';

// Generate proper UUID v4
const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

export const migrateInvalidGoalIds = async (userId: string): Promise<void> => {
  try {
    console.log('Starting goal ID migration...');
    
    // Find goals with invalid UUIDs (our custom format)
    const allGoals = await db.goals.where('uid').equals(userId).toArray();
    const invalidGoals = allGoals.filter(goal => 
      goal.id.startsWith('goal_') || !goal.id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
    );
    
    console.log(`Found ${invalidGoals.length} goals with invalid IDs`);
    
    for (const oldGoal of invalidGoals) {
      const newId = generateUUID();
      const newGoal: Goal = {
        ...oldGoal,
        id: newId,
        dirty: 1 // Mark for sync since we're changing the ID
      };
      
      // Delete old record and insert new one
      await db.goals.delete(oldGoal.id);
      await db.goals.put(newGoal);
      
      console.log(`Migrated goal: ${oldGoal.title} (${oldGoal.id} → ${newId})`);
    }
    
    console.log('Goal ID migration completed');
  } catch (error) {
    console.error('Migration failed:', error);
  }
};
