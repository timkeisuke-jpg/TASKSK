
export type ViewState = 'HOME' | 'CALENDAR' | 'INBOX' | 'DASHBOARD' | 'DONE_HISTORY' | 'SETTINGS';

// Change from union type to string to support dynamic categories
export type TaskCategory = string;

export interface CategoryDef {
    id: string;
    name: string;
    color: string; // Tailwind class suffix e.g. 'blue', 'emerald', 'violet'
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  parentId?: string;
  children: string[];
  dueDate: Date | null;
  completed: boolean;
  completedAt?: Date;
  createdAt: Date;
  timeSpent: number; // seconds
  logs: ActivityLog[];
  category: TaskCategory;
}

export interface ActivityLog {
  id: string;
  type: 'CREATED' | 'EDITED' | 'FOCUS_SESSION' | 'COMPLETED';
  timestamp: Date;
  details?: string;
  duration?: number;
}

export interface Habit {
  id: string;
  title: string;
  streak: number;
  lastCompleted: Date | null;
  history: Date[];
  createdAt: Date;
}

export interface UserSettings {
  firebaseConfig: string; // JSON string
  userName: string;
  googleApiKey?: string;
  categories: CategoryDef[]; // User defined categories
}

export interface Notification {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}
