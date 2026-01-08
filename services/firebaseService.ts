import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import { getFirestore, collection, doc, setDoc, deleteDoc, onSnapshot, Firestore } from "firebase/firestore";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, Auth, User, Unsubscribe } from "firebase/auth";
import { Task, Habit } from "../types";

let app: FirebaseApp | undefined;
let db: Firestore | undefined;
let auth: Auth | undefined;

export const initFirebase = (configStr: string) => {
    try {
        if (!configStr) return false;
        const config = JSON.parse(configStr);
        if (getApps().length === 0) {
            app = initializeApp(config);
        } else {
            app = getApp();
        }
        db = getFirestore(app);
        auth = getAuth(app);
        return true;
    } catch (e) {
        console.error("Firebase Init Error", e);
        return false;
    }
};

export const loginWithGoogle = async () => {
    if (!auth) throw new Error("Firebase not initialized");
    const provider = new GoogleAuthProvider();
    return signInWithPopup(auth, provider);
};

export const logout = async () => {
    if (!auth) return;
    return signOut(auth);
};

export const observeAuthState = (callback: (user: User | null) => void): Unsubscribe => {
    if (!auth) return () => {};
    return onAuthStateChanged(auth, callback);
};

export const subscribeToData = (
    userId: string, 
    onTasksUpdate: (tasks: Task[]) => void,
    onHabitsUpdate: (habits: Habit[]) => void
) => {
    if (!db) return () => {};

    const tasksUnsub = onSnapshot(collection(db, "users", userId, "tasks"), (snapshot) => {
        const tasks = snapshot.docs.map(doc => {
             const data = doc.data();
             return {
                 ...data,
                 dueDate: data.dueDate?.seconds ? new Date(data.dueDate.seconds * 1000) : (data.dueDate ? new Date(data.dueDate) : null),
                 createdAt: data.createdAt?.seconds ? new Date(data.createdAt.seconds * 1000) : (data.createdAt ? new Date(data.createdAt) : new Date()),
                 completedAt: data.completedAt?.seconds ? new Date(data.completedAt.seconds * 1000) : (data.completedAt ? new Date(data.completedAt) : undefined),
                 logs: (data.logs || []).map((l: any) => ({
                     ...l,
                     timestamp: l.timestamp?.seconds ? new Date(l.timestamp.seconds * 1000) : new Date(l.timestamp)
                 }))
             } as Task;
        });
        onTasksUpdate(tasks);
    });

    const habitsUnsub = onSnapshot(collection(db, "users", userId, "habits"), (snapshot) => {
        const habits = snapshot.docs.map(doc => {
            const data = doc.data();
            return {
                ...data,
                lastCompleted: data.lastCompleted?.seconds ? new Date(data.lastCompleted.seconds * 1000) : (data.lastCompleted ? new Date(data.lastCompleted) : null),
                history: (data.history || []).map((d: any) => d.seconds ? new Date(d.seconds * 1000) : new Date(d))
            } as Habit;
        });
        onHabitsUpdate(habits);
    });

    return () => {
        tasksUnsub();
        habitsUnsub();
    };
};

export const syncTask = async (userId: string, task: Task) => {
    if (!db) return;
    await setDoc(doc(db, "users", userId, "tasks", task.id), task);
};

export const syncDeleteTask = async (userId: string, taskId: string) => {
    if (!db) return;
    await deleteDoc(doc(db, "users", userId, "tasks", taskId));
};

export const syncHabit = async (userId: string, habit: Habit) => {
    if (!db) return;
    await setDoc(doc(db, "users", userId, "habits", habit.id), habit);
};