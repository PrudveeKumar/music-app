import { supabase } from '../auth/AuthContext';
import { db, Goal, TaskEntry, BuddyConnection, SharedStreak } from '../db/client';

export interface SyncResult {
  success: boolean;
  pushed: number;
  pulled: number;
  tasksPushed: number;
  tasksPulled: number;
  buddyConnectionsPushed: number;
  buddyConnectionsPulled: number;
  sharedStreaksPushed: number;
  sharedStreaksPulled: number;
  errors: string[];
}

export class SyncService {
  private static instance: SyncService;
  
  static getInstance(): SyncService {
    if (!SyncService.instance) {
      SyncService.instance = new SyncService();
    }
    return SyncService.instance;
  }

  async syncGoals(userId: string): Promise<SyncResult> {
    const result: SyncResult = { 
      success: false, 
      pushed: 0, 
      pulled: 0, 
      tasksPushed: 0, 
      tasksPulled: 0, 
      buddyConnectionsPushed: 0,
      buddyConnectionsPulled: 0,
      sharedStreaksPushed: 0,
      sharedStreaksPulled: 0,
      errors: [] 
    };
    
    try {
      console.log('Starting sync for user:', userId);
      
      // Step 1: Ensure user profile exists
      await this.ensureUserProfile(userId);
      
      // Step 2: Push local dirty records to Supabase
      const dirtyGoals = await db.goals.where('uid').equals(userId).and(g => g.dirty === 1).toArray();
      console.log('Found dirty goals:', dirtyGoals.length);
      
      for (const goal of dirtyGoals) {
        try {
          console.log('Syncing goal:', goal.title);
          const { error } = await supabase
            .from('goals')
            .upsert({
              id: goal.id,
              uid: goal.uid,
              title: goal.title,
              period: goal.period,
              target: goal.target,
              progress: goal.progress,
              status: goal.status,
              updated_at: new Date(goal.updatedAt).toISOString()
            });

          if (error) {
            console.error('Sync error for goal:', error);
            result.errors.push(`Failed to sync goal "${goal.title}": ${error.message}`);
          } else {
            // Mark as synced
            await db.goals.update(goal.id, { dirty: 0 });
            result.pushed++;
            console.log('Successfully synced goal:', goal.title);
          }
        } catch (err) {
          console.error('Exception syncing goal:', err);
          result.errors.push(`Error syncing goal "${goal.title}": ${err}`);
        }
      }

      // Step 3: Pull updates from Supabase
      const lastSync = await this.getLastSyncTime(userId);
      console.log('Last sync time:', lastSync);
      
      const { data: remoteGoals, error: fetchError } = await supabase
        .from('goals')
        .select('*')
        .eq('uid', userId)
        .gt('updated_at', lastSync);

      if (fetchError) {
        console.error('Fetch error:', fetchError);
        result.errors.push(`Failed to fetch remote goals: ${fetchError.message}`);
      } else if (remoteGoals) {
        console.log('Found remote goals:', remoteGoals.length);
        for (const remoteGoal of remoteGoals) {
          try {
            const localGoal: Goal = {
              id: remoteGoal.id,
              uid: remoteGoal.uid,
              title: remoteGoal.title,
              period: remoteGoal.period,
              target: remoteGoal.target,
              progress: remoteGoal.progress,
              status: remoteGoal.status,
              updatedAt: new Date(remoteGoal.updated_at).getTime(),
              dirty: 0 // From server, so clean
            };
            
            await db.goals.put(localGoal);
            result.pulled++;
            console.log('Pulled goal:', remoteGoal.title);
          } catch (err) {
            console.error('Error storing remote goal:', err);
            result.errors.push(`Error storing remote goal "${remoteGoal.title}": ${err}`);
          }
        }
      }

      // Step 4: Sync Tasks
      await this.syncTasks(userId, result);

      // Step 5: Sync Buddy Connections
      await this.syncBuddyConnections(userId, result);

      // Step 6: Sync Shared Streaks
      await this.syncSharedStreaks(userId, result);

      // Step 7: Update last sync time
      await this.setLastSyncTime(userId);
      
      result.success = result.errors.length === 0;
      console.log('Sync result:', result);
      return result;
      
    } catch (error) {
      result.errors.push(`Sync failed: ${error}`);
      return result;
    }
  }

  private async syncTasks(userId: string, result: SyncResult): Promise<void> {
    try {
      // Push dirty tasks to Supabase
      const dirtyTasks = await db.tasks.where('uid').equals(userId).and(t => t.dirty === 1).toArray();
      console.log('Found dirty tasks:', dirtyTasks.length);
      
      for (const task of dirtyTasks) {
        try {
          console.log('Syncing task:', task.description);
          const { error } = await supabase
            .from('tasks')
            .upsert({
              id: task.id,
              uid: task.uid,
              description: task.description,
              category: task.category,
              started_at: new Date(task.startedAt).toISOString(),
              ended_at: new Date(task.endedAt).toISOString(),
              duration: task.duration,
              updated_at: new Date(task.updatedAt).toISOString()
            });

          if (error) {
            console.error('Sync error for task:', error);
            result.errors.push(`Failed to sync task "${task.description}": ${error.message}`);
          } else {
            await db.tasks.update(task.id, { dirty: 0 });
            result.tasksPushed++;
            console.log('Successfully synced task:', task.description);
          }
        } catch (err) {
          console.error('Exception syncing task:', err);
          result.errors.push(`Error syncing task "${task.description}": ${err}`);
        }
      }

      // Pull remote tasks
      const lastSync = await this.getLastSyncTime(userId);
      const { data: remoteTasks, error: fetchError } = await supabase
        .from('tasks')
        .select('*')
        .eq('uid', userId)
        .gt('updated_at', lastSync);

      if (fetchError) {
        console.error('Fetch tasks error:', fetchError);
        result.errors.push(`Failed to fetch remote tasks: ${fetchError.message}`);
      } else if (remoteTasks) {
        console.log('Found remote tasks:', remoteTasks.length);
        for (const remoteTask of remoteTasks) {
          try {
            const localTask: TaskEntry = {
              id: remoteTask.id,
              uid: remoteTask.uid,
              description: remoteTask.description,
              category: remoteTask.category,
              startedAt: new Date(remoteTask.started_at).getTime(),
              endedAt: new Date(remoteTask.ended_at).getTime(),
              duration: remoteTask.duration,
              updatedAt: new Date(remoteTask.updated_at).getTime(),
              dirty: 0
            };
            
            await db.tasks.put(localTask);
            result.tasksPulled++;
            console.log('Pulled task:', remoteTask.description);
          } catch (err) {
            console.error('Error storing remote task:', err);
            result.errors.push(`Error storing remote task "${remoteTask.description}": ${err}`);
          }
        }
      }
    } catch (error) {
      console.error('Task sync error:', error);
      result.errors.push(`Task sync failed: ${error}`);
    }
  }

  private async syncBuddyConnections(userId: string, result: SyncResult): Promise<void> {
    try {
      // Push dirty buddy connections to Supabase
      const dirtyConnections = await db.buddyConnections
        .where('requesterId').equals(userId)
        .or('receiverId').equals(userId)
        .and(c => c.dirty === 1)
        .toArray();
      
      console.log('Found dirty buddy connections:', dirtyConnections.length);
      
      for (const connection of dirtyConnections) {
        try {
          console.log('Syncing buddy connection:', connection.id);
          const { error } = await supabase
            .from('buddy_connections')
            .upsert({
              id: connection.id,
              requester_id: connection.requesterId,
              receiver_id: connection.receiverId,
              status: connection.status,
              created_at: new Date(connection.createdAt).toISOString(),
              updated_at: new Date(connection.updatedAt).toISOString()
            });

          if (error) {
            console.error('Sync error for buddy connection:', error);
            result.errors.push(`Failed to sync buddy connection: ${error.message}`);
          } else {
            await db.buddyConnections.update(connection.id, { dirty: 0 });
            result.buddyConnectionsPushed++;
            console.log('Successfully synced buddy connection:', connection.id);
          }
        } catch (err) {
          console.error('Exception syncing buddy connection:', err);
          result.errors.push(`Error syncing buddy connection: ${err}`);
        }
      }

      // Pull remote buddy connections
      const lastSync = await this.getLastSyncTime(userId);
      const { data: remoteConnections, error: fetchError } = await supabase
        .from('buddy_connections')
        .select('*')
        .or(`requester_id.eq.${userId},receiver_id.eq.${userId}`)
        .gt('updated_at', lastSync);

      if (fetchError) {
        console.error('Fetch buddy connections error:', fetchError);
        result.errors.push(`Failed to fetch remote buddy connections: ${fetchError.message}`);
      } else if (remoteConnections) {
        console.log('Found remote buddy connections:', remoteConnections.length);
        for (const remoteConnection of remoteConnections) {
          try {
            const localConnection: BuddyConnection = {
              id: remoteConnection.id,
              requesterId: remoteConnection.requester_id,
              receiverId: remoteConnection.receiver_id,
              status: remoteConnection.status,
              createdAt: new Date(remoteConnection.created_at).getTime(),
              updatedAt: new Date(remoteConnection.updated_at).getTime(),
              dirty: 0
            };
            
            await db.buddyConnections.put(localConnection);
            result.buddyConnectionsPulled++;
            console.log('Pulled buddy connection:', remoteConnection.id);
          } catch (err) {
            console.error('Error storing remote buddy connection:', err);
            result.errors.push(`Error storing remote buddy connection: ${err}`);
          }
        }
      }
    } catch (error) {
      console.error('Buddy connection sync error:', error);
      result.errors.push(`Buddy connection sync failed: ${error}`);
    }
  }

  private async syncSharedStreaks(userId: string, result: SyncResult): Promise<void> {
    try {
      // Push dirty shared streaks to Supabase
      const dirtyStreaks = await db.sharedStreaks
        .where('user1Id').equals(userId)
        .or('user2Id').equals(userId)
        .and(s => s.dirty === 1)
        .toArray();
      
      console.log('Found dirty shared streaks:', dirtyStreaks.length);
      
      for (const streak of dirtyStreaks) {
        try {
          console.log('Syncing shared streak:', streak.id);
          const { error } = await supabase
            .from('shared_streaks')
            .upsert({
              id: streak.id,
              user1_id: streak.user1Id,
              user2_id: streak.user2Id,
              goal_title: streak.goalTitle,
              user1_progress: streak.user1Progress,
              user2_progress: streak.user2Progress,
              current_streak: streak.currentStreak,
              longest_streak: streak.longestStreak,
              last_completed_date: streak.lastCompletedDate,
              created_at: new Date(streak.createdAt).toISOString(),
              updated_at: new Date(streak.updatedAt).toISOString()
            });

          if (error) {
            console.error('Sync error for shared streak:', error);
            result.errors.push(`Failed to sync shared streak: ${error.message}`);
          } else {
            await db.sharedStreaks.update(streak.id, { dirty: 0 });
            result.sharedStreaksPushed++;
            console.log('Successfully synced shared streak:', streak.id);
          }
        } catch (err) {
          console.error('Exception syncing shared streak:', err);
          result.errors.push(`Error syncing shared streak: ${err}`);
        }
      }

      // Pull remote shared streaks
      const lastSync = await this.getLastSyncTime(userId);
      const { data: remoteStreaks, error: fetchError } = await supabase
        .from('shared_streaks')
        .select('*')
        .or(`user1_id.eq.${userId},user2_id.eq.${userId}`)
        .gt('updated_at', lastSync);

      if (fetchError) {
        console.error('Fetch shared streaks error:', fetchError);
        result.errors.push(`Failed to fetch remote shared streaks: ${fetchError.message}`);
      } else if (remoteStreaks) {
        console.log('Found remote shared streaks:', remoteStreaks.length);
        for (const remoteStreak of remoteStreaks) {
          try {
            const localStreak: SharedStreak = {
              id: remoteStreak.id,
              user1Id: remoteStreak.user1_id,
              user2Id: remoteStreak.user2_id,
              goalTitle: remoteStreak.goal_title,
              user1Progress: remoteStreak.user1_progress,
              user2Progress: remoteStreak.user2_progress,
              currentStreak: remoteStreak.current_streak,
              longestStreak: remoteStreak.longest_streak,
              lastCompletedDate: remoteStreak.last_completed_date,
              createdAt: new Date(remoteStreak.created_at).getTime(),
              updatedAt: new Date(remoteStreak.updated_at).getTime(),
              dirty: 0
            };
            
            await db.sharedStreaks.put(localStreak);
            result.sharedStreaksPulled++;
            console.log('Pulled shared streak:', remoteStreak.id);
          } catch (err) {
            console.error('Error storing remote shared streak:', err);
            result.errors.push(`Error storing remote shared streak: ${err}`);
          }
        }
      }
    } catch (error) {
      console.error('Shared streak sync error:', error);
      result.errors.push(`Shared streak sync failed: ${error}`);
    }
  }

  private async ensureUserProfile(userId: string): Promise<void> {
    try {
      const { data: existing } = await supabase
        .from('user_profiles')
        .select('id')
        .eq('id', userId)
        .single();
      
      if (!existing) {
        // Create user profile if it doesn't exist
        const { error } = await supabase
          .from('user_profiles')
          .insert({
            id: userId,
            last_sync: new Date(0).toISOString()
          });
        
        if (error) {
          console.warn('Failed to create user profile:', error.message);
        } else {
          console.log('Created user profile for:', userId);
        }
      }
    } catch (error) {
      console.warn('Error checking user profile:', error);
    }
  }

  private async getLastSyncTime(userId: string): Promise<string> {
    try {
      const { data } = await supabase
        .from('user_profiles')
        .select('last_sync')
        .eq('id', userId)
        .single();
      
      return data?.last_sync || new Date(0).toISOString();
    } catch {
      return new Date(0).toISOString();
    }
  }

  private async setLastSyncTime(userId: string): Promise<void> {
    await supabase
      .from('user_profiles')
      .upsert({
        id: userId,
        last_sync: new Date().toISOString()
      });
  }

  async isOnline(): Promise<boolean> {
    try {
      const { error } = await supabase.from('goals').select('id').limit(1);
      return !error;
    } catch {
      return false;
    }
  }
}

export const syncService = SyncService.getInstance();
