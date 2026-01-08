import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Task, Habit, UserSettings, ViewState, Notification, CategoryDef } from '../types';
import { v4 as uuidv4 } from 'uuid';
import * as fb from '../services/firebaseService';
import { User } from 'firebase/auth';

interface StoreContextType {
  tasks: Task[];
  habits: Habit[];
  settings: UserSettings;
  currentView: ViewState;
  
  addTask: (task: Partial<Task>) => void;
  updateTask: (id: string, updates: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  deleteDemoData: () => void;
  restoreDemoData: () => void;
  toggleTaskCompletion: (id: string) => void;
  moveTaskToDate: (id: string, date: Date | null) => void;
  
  addHabit: (title: string) => void;
  toggleHabit: (id: string) => void;
  deleteHabit: (id: string) => void;
  
  updateSettings: (newSettings: Partial<UserSettings>) => void;
  setCurrentView: (view: ViewState) => void;
  resetData: () => void;
  
  isDetailOpen: boolean;
  selectedTaskId: string | null; // If 'new', it's creation mode
  newTaskInit: Partial<Task>; // Initial data for new task
  openTaskDetail: (id: string) => void;
  openTaskCreator: (initData?: Partial<Task>) => void; // Allow initial data
  closeTaskDetail: () => void;
  
  notifications: Notification[];
  showNotification: (message: string, type?: 'success' | 'error' | 'info') => void;
  dismissNotification: (id: string) => void;

  user: User | null;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

const DEFAULT_CATEGORIES: CategoryDef[] = [
    { id: 'work', name: 'Work', color: 'blue' },
    { id: 'personal', name: 'Personal', color: 'emerald' },
    { id: 'learning', name: 'Learning', color: 'violet' },
    { id: 'health', name: 'Health', color: 'rose' },
    { id: 'shopping', name: 'Shopping', color: 'orange' },
    { id: 'other', name: 'Other', color: 'slate' }
];

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [user, setUser] = useState<User | null>(null);
  
  const showNotification = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
      const id = uuidv4();
      setNotifications(prev => [...prev, { id, message, type }]);
      setTimeout(() => dismissNotification(id), 3000);
  }, []);
  
  const dismissNotification = (id: string) => setNotifications(prev => prev.filter(n => n.id !== id));

  const [tasks, setTasks] = useState<Task[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [settings, setSettings] = useState<UserSettings>(() => {
    try {
        const saved = localStorage.getItem('tasksk_settings');
        const parsed = saved ? JSON.parse(saved) : {};
        return { 
            firebaseConfig: '', 
            userName: 'Guest', 
            categories: DEFAULT_CATEGORIES,
            ...parsed 
        };
    } catch {
        return { firebaseConfig: '', userName: 'Guest', categories: DEFAULT_CATEGORIES };
    }
  });

  const [currentView, setCurrentView] = useState<ViewState>('INBOX');
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [newTaskInit, setNewTaskInit] = useState<Partial<Task>>({});

  const generateDemoData = () => {
      const now = new Date();
      const tomorrow = new Date(now); tomorrow.setDate(tomorrow.getDate() + 1);
      const dayAfterTomorrow = new Date(now); dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 2);
      const nextWeek = new Date(now); nextWeek.setDate(nextWeek.getDate() + 7);
      const yesterday = new Date(now); yesterday.setDate(yesterday.getDate() - 1);
      const threeDaysAgo = new Date(now); threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
      
      let newTasks: Task[] = [];
      const create = (title: string, cat: string, parentId?: string, isCompleted = false, due: Date | null = null): Task => {
          const id = uuidv4();
          const t: Task = {
              id, title: `[デモ] ${title}`, children: [], parentId,
              dueDate: due,
              completed: isCompleted,
              completedAt: isCompleted ? new Date() : undefined,
              createdAt: now,
              timeSpent: 0,
              logs: [],
              category: cat
          };
          newTasks.push(t);
          if (parentId) {
              const pIndex = newTasks.findIndex(pt => pt.id === parentId);
              if (pIndex >= 0) {
                  newTasks[pIndex] = {
                      ...newTasks[pIndex],
                      children: [...newTasks[pIndex].children, id]
                  };
              }
          }
          return t;
      };

      // 1. Projects (Ongoing)
      const p1 = create("React学習: 中級編", 'Learning', undefined, false, nextWeek);
      create("Hooksの詳細理解", 'Learning', p1.id, true, yesterday);
      create("Custom Hooksの実装練習", 'Learning', p1.id, false, now);
      create("パフォーマンス最適化の学習", 'Learning', p1.id, false, tomorrow);

      const p2 = create("京都旅行の計画", 'Personal', undefined, false, dayAfterTomorrow);
      create("新幹線の予約", 'Personal', p2.id, true, threeDaysAgo);
      create("ホテルの予約確認", 'Personal', p2.id, false, now);
      create("観光ルートの作成", 'Personal', p2.id, false, now);
      create("荷造りリスト作成", 'Personal', p2.id, false, tomorrow);

      const p3 = create("新規アプリ開発PJ", 'Work', undefined, false, nextWeek);
      create("要件定義書の作成", 'Work', p3.id, true, yesterday);
      create("UIデザインのラフ作成", 'Work', p3.id, false, now);
      create("技術スタックの選定", 'Work', p3.id, false, now);
      create("DB設計", 'Work', p3.id, false, dayAfterTomorrow);

      // 2. Overdue Tasks
      create("経費精算の提出", 'Work', undefined, false, yesterday);
      create("図書館の本を返却", 'Personal', undefined, false, threeDaysAgo);

      // 3. Today's Tasks
      create("部屋の掃除", 'Personal', undefined, false, now);
      create("クライアントへメール返信", 'Work', undefined, false, now);
      create("ジムに行く", 'Health', undefined, false, now);

      // 4. Tomorrow's Tasks
      create("週次ミーティング資料作成", 'Work', undefined, false, tomorrow);
      create("美容院の予約", 'Personal', undefined, false, tomorrow);

      // 5. Inbox (No Date)
      create("洗剤の補充", 'Shopping', undefined, false, null);
      create("積読本を消化する", 'Learning', undefined, false, null);
      create("パスポートの更新手続き", 'Other', undefined, false, null);
      create("新しいランニングシューズを探す", 'Shopping', undefined, false, null);
      create("ふるさと納税の返礼品選定", 'Other', undefined, false, null);
      create("PCのバックアップ", 'Work', undefined, false, null);

      setTasks(newTasks);
      setHabits([
          { id: uuidv4(), title: "[デモ] 朝のストレッチ", streak: 3, lastCompleted: now, history: [now, yesterday, threeDaysAgo], createdAt: threeDaysAgo },
          { id: uuidv4(), title: "[デモ] 読書30分", streak: 1, lastCompleted: yesterday, history: [yesterday], createdAt: yesterday },
          { id: uuidv4(), title: "[デモ] 水を2L飲む", streak: 0, lastCompleted: null, history: [], createdAt: now },
      ]);
      showNotification("デモデータを読み込みました", "info");
  };

  useEffect(() => {
      try {
          const savedTasks = localStorage.getItem('tasksk_tasks');
          const savedHabits = localStorage.getItem('tasksk_habits');
          if (savedTasks && savedTasks !== "[]") {
              const parsed = JSON.parse(savedTasks);
              const validTasks = parsed.map((t: any) => ({
                  ...t, 
                  dueDate: t.dueDate ? new Date(t.dueDate) : null,
                  createdAt: t.createdAt ? new Date(t.createdAt) : new Date(),
                  completedAt: t.completedAt ? new Date(t.completedAt) : undefined,
                  logs: (t.logs || []).map((l: any) => ({...l, timestamp: new Date(l.timestamp)})), 
                  children: t.children || []
              }));
              setTasks(validTasks);
          } else {
              generateDemoData();
          }
          if (savedHabits) {
              setHabits(JSON.parse(savedHabits).map((h: any) => ({
                  ...h,
                  lastCompleted: h.lastCompleted ? new Date(h.lastCompleted) : null,
                  history: (h.history || []).map((d: any) => new Date(d)),
                  createdAt: h.createdAt ? new Date(h.createdAt) : new Date()
              })));
          }
      } catch (e) {
          generateDemoData();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Auto-Complete Consistency Check ---
  useEffect(() => {
      // If a parent task is active but all children are done, mark parent done.
      // If a parent task is done but has active children, mark parent active.
      let needsUpdate = false;
      const updates: { id: string, changes: Partial<Task> }[] = [];

      tasks.forEach(parent => {
          if (parent.children && parent.children.length > 0) {
              const children = tasks.filter(c => c.parentId === parent.id);
              if (children.length > 0) {
                  const allDone = children.every(c => c.completed);
                  
                  if (parent.completed !== allDone) {
                      updates.push({ 
                          id: parent.id, 
                          changes: { 
                              completed: allDone, 
                              completedAt: allDone ? new Date() : undefined 
                          } 
                      });
                      needsUpdate = true;
                  }
              }
          }
      });

      if (needsUpdate) {
          setTasks(prev => prev.map(t => {
              const update = updates.find(u => u.id === t.id);
              if (update) {
                  const updated = { ...t, ...update.changes };
                  if (user) fb.syncTask(user.uid, updated);
                  return updated;
              }
              return t;
          }));
          if (updates.some(u => u.changes.completed)) {
              showNotification("プロジェクトが完了しました！", "success");
          }
      }
  }, [tasks, user]); // Run whenever tasks change

  useEffect(() => {
      if(!user) localStorage.setItem('tasksk_tasks', JSON.stringify(tasks));
  }, [tasks, user]);
  useEffect(() => {
      if(!user) localStorage.setItem('tasksk_habits', JSON.stringify(habits));
  }, [habits, user]);
  useEffect(() => {
      localStorage.setItem('tasksk_settings', JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
      if (settings.firebaseConfig) {
          const success = fb.initFirebase(settings.firebaseConfig);
          if (success) {
              const unsub = fb.observeAuthState((u) => { setUser(u); });
              return () => unsub();
          }
      }
  }, [settings.firebaseConfig]);

  useEffect(() => {
      if (user) {
          const unsubData = fb.subscribeToData(user.uid, 
              (remoteTasks) => {
                  const fixedTasks = remoteTasks.map(t => ({
                      ...t,
                      dueDate: t.dueDate ? new Date(t.dueDate) : null,
                      createdAt: new Date(t.createdAt),
                      completedAt: t.completedAt ? new Date(t.completedAt) : undefined,
                      logs: (t.logs || []).map(l => ({ ...l, timestamp: new Date(l.timestamp) }))
                  }));
                  setTasks(fixedTasks);
              },
              (remoteHabits) => {
                  const fixedHabits = remoteHabits.map(h => ({
                      ...h,
                      lastCompleted: h.lastCompleted ? new Date(h.lastCompleted) : null,
                      history: (h.history || []).map(d => new Date(d)),
                      createdAt: h.createdAt ? new Date(h.createdAt) : new Date()
                  }));
                  setHabits(fixedHabits);
              }
          );
          return () => unsubData();
      }
  }, [user]);

  const login = async () => {
      try { await fb.loginWithGoogle(); showNotification("ログインしました"); } 
      catch (e) { console.error(e); showNotification("ログイン失敗", "error"); }
  };
  const logout = async () => { await fb.logout(); setUser(null); showNotification("ログアウトしました"); };

  const addTask = (taskOverride: Partial<Task>) => {
    const newTask: Task = {
      id: uuidv4(), 
      title: 'New Task', 
      children: [], 
      dueDate: null, 
      completed: false, 
      createdAt: new Date(), 
      timeSpent: 0, 
      logs: [{ id: uuidv4(), type: 'CREATED', timestamp: new Date() }], 
      category: 'Other', 
      ...taskOverride
    };
    setTasks(prev => {
        const next = [...prev, newTask];
        if (newTask.parentId) {
            const parent = prev.find(p => p.id === newTask.parentId);
            if (parent) {
                // If we add a new subtask, parent must become incomplete if it was complete
                const updatedParent = { 
                    ...parent, 
                    children: [...parent.children, newTask.id],
                    completed: false, // Re-open parent
                    completedAt: undefined
                };
                if (user) fb.syncTask(user.uid, updatedParent);
                return next.map(t => t.id === parent.id ? updatedParent : t);
            }
        }
        return next;
    });
    if (user) fb.syncTask(user.uid, newTask);
    showNotification("タスクを保存しました");
  };

  const updateTask = (id: string, updates: Partial<Task>) => {
    setTasks(prev => {
        const next = prev.map(t => {
            if(t.id === id) {
                const updated = { ...t, ...updates };
                if(user) fb.syncTask(user.uid, updated);
                return updated;
            }
            return t;
        });
        return next;
    });
  };

  const deleteTask = (id: string) => {
    const getIds = (tid: string, list: Task[]): string[] => {
        const children = list.filter(t => t.parentId === tid);
        return [tid, ...children.flatMap(c => getIds(c.id, list))];
    };
    
    // Check parent before deleting
    const targetTask = tasks.find(t => t.id === id);
    const parentId = targetTask?.parentId;

    setTasks(prev => {
        const ids = getIds(id, prev);
        let next = prev.filter(t => !ids.includes(t.id));
        
        // If we deleted a child, check if parent should be auto-completed
        if (parentId) {
            const parent = next.find(t => t.id === parentId);
            if (parent) {
                const siblings = next.filter(t => t.parentId === parentId);
                // If all remaining siblings are done, or no siblings left (and parent was tracked as project),
                // Note: If no siblings left, it's just a regular task now.
                // If siblings exist and all done, complete parent.
                if (siblings.length > 0 && siblings.every(s => s.completed)) {
                    const updatedParent = { ...parent, completed: true, completedAt: new Date() };
                    next = next.map(t => t.id === parentId ? updatedParent : t);
                    if(user) fb.syncTask(user.uid, updatedParent);
                }
            }
        }

        if(user) ids.forEach(delId => fb.syncDeleteTask(user.uid, delId));
        return next;
    });
    showNotification("タスクを削除しました", "info");
  };

  const deleteDemoData = () => {
    if(window.confirm("全てのデモデータ（[デモ]とついているもの）を削除しますか？")) {
        setTasks(prev => prev.filter(t => !t.title.includes("[デモ]")));
        setHabits(prev => prev.filter(h => !h.title.includes("[デモ]")));
        showNotification("デモデータを削除しました");
    }
  };

  const restoreDemoData = () => {
      if(window.confirm("デモデータを復活させますか？（既存のデータに追加されます）")) {
          generateDemoData();
      }
  };

  const toggleTaskCompletion = (id: string) => {
    setTasks(prev => {
        const targetIndex = prev.findIndex(t => t.id === id);
        if (targetIndex === -1) return prev;

        const target = prev[targetIndex];
        const newCompletedStatus = !target.completed;
        const now = new Date();

        let newTasks = [...prev];

        // 1. Update target task
        const updatedTarget = {
            ...target,
            completed: newCompletedStatus,
            completedAt: newCompletedStatus ? now : undefined
        };
        newTasks[targetIndex] = updatedTarget;

        if (newCompletedStatus) showNotification("完了！", "success");

        // Note: The parent auto-completion logic is now handled by the useEffect consistency check
        // to ensure it works for all cases (drag/drop/bulk edits/etc)
        
        // Sync changes
        if (user) {
            fb.syncTask(user.uid, newTasks[targetIndex]);
        }

        return newTasks;
    });
  };

  const moveTaskToDate = (id: string, date: Date | null) => { updateTask(id, { dueDate: date }); showNotification("スケジュールを変更しました"); };
  
  const addHabit = (title: string) => {
    const h: Habit = { id: uuidv4(), title, streak: 0, lastCompleted: null, history: [], createdAt: new Date() };
    setHabits(p => [...p, h]);
    if(user) fb.syncHabit(user.uid, h);
    showNotification("習慣を追加しました");
  };
  const toggleHabit = (id: string) => {
    setHabits(prev => prev.map(h => {
        if(h.id !== id) return h;
        const today = new Date();
        const updated = { ...h, streak: h.streak + 1, lastCompleted: today, history: [...h.history, today] };
        if(user) fb.syncHabit(user.uid, updated);
        return updated;
    }));
    showNotification("習慣を記録しました！", "success");
  };
  const deleteHabit = (id: string) => {
      if(window.confirm("この習慣を削除しますか？")) {
          setHabits(prev => prev.filter(h => h.id !== id));
          // If synced, would need a deleteHabit in firebase service, assuming locally for now or add it later
          showNotification("習慣を削除しました");
      }
  };

  const resetData = () => {
      if(window.confirm("全てのデータをリセットしてデモデータを読み込みますか？")) {
          localStorage.removeItem('tasksk_tasks'); localStorage.removeItem('tasksk_habits'); generateDemoData();
      }
  };

  return (
    <StoreContext.Provider value={{
      tasks, habits, settings, currentView,
      addTask, updateTask, deleteTask, deleteDemoData, restoreDemoData, toggleTaskCompletion, moveTaskToDate,
      addHabit, toggleHabit, deleteHabit, updateSettings: (s) => setSettings(p => ({...p, ...s})),
      setCurrentView, isDetailOpen, selectedTaskId, newTaskInit,
      openTaskDetail: (id) => { setSelectedTaskId(id); setIsDetailOpen(true); },
      openTaskCreator: (initData) => { setNewTaskInit(initData || {}); setSelectedTaskId('new'); setIsDetailOpen(true); },
      closeTaskDetail: () => { setIsDetailOpen(false); setSelectedTaskId(null); setNewTaskInit({}); },
      notifications, showNotification, dismissNotification,
      user, login, logout, resetData
    }}>
      {children}
    </StoreContext.Provider>
  );
};
export const useStore = () => {
    const ctx = useContext(StoreContext);
    if(!ctx) throw new Error("useStore must be used within StoreProvider");
    return ctx;
};