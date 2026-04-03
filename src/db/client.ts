import Dexie, { Table } from 'dexie';

export interface Goal {
  id: string; // uuid
  uid: string;
  title: string;
  period: 'day' | 'week';
  target: number; // numeric target (e.g. pomodoro sessions or tasks)
  progress: number;
  status: 'pending' | 'complete';
  updatedAt: number; // epoch ms
  dirty?: 0 | 1; // flagged for sync
  // Collaboration fields
  isShared?: boolean;
  sharedWith?: string; // uuid of buddy
  sharedGoalId?: string; // links paired goals
}

export interface TaskEntry {
  id: string; // uuid
  uid: string;
  description: string;
  category: string; // Study, Code, Research, Break, etc.
  startedAt: number; // epoch ms when task started
  endedAt: number; // epoch ms when task ended
  duration: number; // duration in minutes
  updatedAt: number; // epoch ms
  dirty?: 0 | 1; // flagged for sync
}

export interface BuddyConnection {
  id: string;
  requesterId: string;
  receiverId: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: number;
  updatedAt: number;
  dirty?: 0 | 1;
}

export interface SharedStreak {
  id: string;
  user1Id: string;
  user2Id: string;
  goalTitle: string;
  user1Progress: number; // 0 or 1 for daily goals
  user2Progress: number; // 0 or 1 for daily goals
  currentStreak: number;
  longestStreak: number;
  lastCompletedDate?: string; // YYYY-MM-DD format
  createdAt: number;
  updatedAt: number;
  dirty?: 0 | 1;
}

export interface ActivityFeedItem {
  id: string;
  userId: string;
  buddyId: string;
  activityType: string;
  activityData: any; // flexible JSON data
  createdAt: number;
  dirty?: 0 | 1;
}

export class LocalDB extends Dexie {
  goals!: Table<Goal, string>;
  tasks!: Table<TaskEntry, string>;
  buddyConnections!: Table<BuddyConnection, string>;
  sharedStreaks!: Table<SharedStreak, string>;
  activityFeed!: Table<ActivityFeedItem, string>;
  
  constructor() {
    super('study_music_local');
    this.version(1).stores({
      goals: 'id, uid, period, status, updatedAt'
    });
    this.version(2).stores({
      goals: 'id, uid, period, status, updatedAt',
      tasks: 'id, uid, category, startedAt, endedAt, updatedAt'
    });
    this.version(3).stores({
      goals: 'id, uid, period, status, updatedAt, isShared, sharedWith',
      tasks: 'id, uid, category, startedAt, endedAt, updatedAt',
      buddyConnections: 'id, requesterId, receiverId, status, updatedAt',
      sharedStreaks: 'id, user1Id, user2Id, updatedAt',
      activityFeed: 'id, userId, buddyId, createdAt'
    });
    this.version(4).stores({
      goals: 'id, uid, period, status, updatedAt, dirty',
      tasks: 'id, uid, category, startedAt, endedAt, updatedAt, dirty',
      buddyConnections: 'id, requesterId, receiverId, status, createdAt, updatedAt, dirty',
      sharedStreaks: 'id, user1Id, user2Id, goalTitle, currentStreak, longestStreak, createdAt, updatedAt, dirty',
      activityFeed: 'id, userId, type, content, createdAt, dirty'
    });
  }
}

export const db = new LocalDB();
