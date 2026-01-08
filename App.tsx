import React, { useState } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { TodoView, CalendarView, DashboardView, DoneHistoryView } from './components/Views';
import { SettingsView } from './components/Settings';
import { EditPanel } from './components/EditPanel';
import { Inbox, Calendar, Home, Settings, PlusCircle, CheckCircle2, LayoutDashboard, User, LogOut, X } from 'lucide-react';
import { ViewState } from './types';

const UserSidebar: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
    const { setCurrentView, logout, user, settings } = useStore();
    
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex">
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity" onClick={onClose} />
            <div className="relative w-72 max-w-[85vw] bg-white h-full shadow-2xl animate-in slide-in-from-right duration-300 ml-auto flex flex-col">
                <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-brand-500 rounded-full flex items-center justify-center text-white font-bold text-xl">
                            {settings.userName.charAt(0)}
                        </div>
                        <div>
                            <div className="font-bold text-slate-800">{settings.userName}</div>
                            <div className="text-xs text-slate-500">{user?.email || 'ローカルモード'}</div>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 text-slate-400 hover:bg-slate-50 rounded-full"><X/></button>
                </div>
                
                <div className="flex-1 py-4">
                    <button 
                        onClick={() => { setCurrentView('SETTINGS'); onClose(); }}
                        className="w-full flex items-center gap-4 px-6 py-4 text-slate-700 hover:bg-slate-50 transition-colors font-medium"
                    >
                        <Settings size={20} className="text-slate-400"/>
                        設定
                    </button>
                    {user && (
                        <button 
                            onClick={() => { logout(); onClose(); }}
                            className="w-full flex items-center gap-4 px-6 py-4 text-red-600 hover:bg-red-50 transition-colors font-medium"
                        >
                            <LogOut size={20}/>
                            ログアウト
                        </button>
                    )}
                </div>
                
                <div className="p-6 border-t border-slate-100 text-center text-[10px] text-slate-400">
                    TASKSK v1.2.0<br/>AI-Integrated Workflow
                </div>
            </div>
        </div>
    );
};

const Navigation: React.FC<{ onOpenUserMenu: () => void }> = ({ onOpenUserMenu }) => {
    const { currentView, setCurrentView, openTaskCreator, notifications, dismissNotification, tasks } = useStore();

    const inboxCount = tasks.filter(t => !t.completed && !t.dueDate && !t.parentId).length;
    const myTasksCount = tasks.filter(t => !t.completed && t.dueDate && !t.parentId).length;

    const NavItem = ({ view, icon: Icon, label, count }: { view: ViewState, icon: any, label: string, count?: number }) => (
        <button 
            onClick={() => setCurrentView(view)}
            className={`group flex flex-col items-center justify-center w-full py-1 md:py-3 md:w-auto md:flex-row md:justify-start md:px-5 md:mb-2 rounded-xl transition-all duration-200 ${currentView === view ? 'text-brand-600 bg-brand-50 font-bold' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50 font-medium'}`}
        >
            <div className="relative">
                <Icon size={24} strokeWidth={currentView === view ? 2.5 : 2} className="md:mr-3 md:w-6 md:h-6" />
                {count !== undefined && count > 0 && (
                    <span className="md:hidden absolute -top-1 -right-1 bg-brand-500 text-white text-[10px] font-bold w-4 h-4 flex items-center justify-center rounded-full border border-white">
                        {count > 99 ? '99+' : count}
                    </span>
                )}
            </div>
            <span className="text-[10px] md:text-base mt-1 md:mt-0 flex-1 text-left">{label}</span>
            {count !== undefined && count > 0 && (
                <span className={`hidden md:inline-block text-xs font-bold px-2 py-0.5 rounded-full ${currentView === view ? 'bg-brand-200 text-brand-800' : 'bg-slate-100 text-slate-500 group-hover:bg-slate-200'}`}>
                    {count}
                </span>
            )}
        </button>
    );

    return (
        <>
            {/* Notifications */}
            <div className="fixed top-4 right-4 z-[110] flex flex-col gap-2 pointer-events-none">
                {notifications.map(n => (
                    <div key={n.id} onClick={() => dismissNotification(n.id)} className={`pointer-events-auto shadow-lg rounded-lg px-4 py-3 text-sm font-medium animate-in slide-in-from-right fade-in duration-300 cursor-pointer ${
                        n.type === 'error' ? 'bg-red-50 text-red-700 border border-red-200' :
                        n.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                        'bg-white text-slate-700 border border-slate-200'
                    }`}>
                        {n.message}
                    </div>
                ))}
            </div>

            {/* Floating Action Button (Mobile) */}
            <div className="md:hidden fixed bottom-20 right-4 z-40">
                <button onClick={() => openTaskCreator()} className="bg-brand-600 text-white p-4 rounded-full shadow-xl shadow-brand-500/30 hover:bg-brand-700 active:scale-95 transition-all">
                    <PlusCircle size={28} />
                </button>
            </div>

            {/* Desktop Sidebar */}
            <nav className="hidden md:flex flex-col w-72 lg:w-80 bg-white border-r border-slate-100 h-screen p-6 shadow-[4px_0_24px_-12px_rgba(0,0,0,0.05)] z-20 overflow-y-auto">
                <div className="flex items-center gap-3 px-2 mb-8 shrink-0">
                    <div className="w-10 h-10 bg-gradient-to-tr from-brand-500 to-indigo-500 rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-lg">T</div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-800">TASKSK</h1>
                </div>
                
                <div className="space-y-2">
                    <button onClick={() => openTaskCreator()} className="w-full bg-slate-900 text-white py-3.5 rounded-xl font-bold mb-8 hover:bg-slate-800 transition-all flex items-center justify-center gap-2 shadow-xl shadow-slate-200">
                        <PlusCircle size={20} /> タスク作成
                    </button>
                    
                    <div className="space-y-1">
                        <div className="px-4 text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 mt-2">メイン</div>
                        <NavItem view="CALENDAR" icon={Calendar} label="カレンダー" />
                        <NavItem view="HOME" icon={Home} label="ホーム" count={myTasksCount} />
                        <NavItem view="INBOX" icon={Inbox} label="インボックス" count={inboxCount} />
                    </div>

                    <div className="space-y-1">
                        <div className="px-4 text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 mt-6">分析と履歴</div>
                        <NavItem view="DASHBOARD" icon={LayoutDashboard} label="ダッシュボード" />
                        <NavItem view="DONE_HISTORY" icon={CheckCircle2} label="完了履歴" />
                    </div>
                </div>

                <div className="mt-auto pt-6 border-t border-slate-100 shrink-0">
                    <NavItem view="SETTINGS" icon={Settings} label="設定" />
                </div>
            </nav>

            {/* Mobile Bottom Nav - 5 Items Only */}
            <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-100 pb-safe pt-2 px-2 z-40 flex justify-between items-center shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
                <NavItem view="CALENDAR" icon={Calendar} label="カレンダー" />
                <NavItem view="HOME" icon={Home} label="ホーム" count={myTasksCount} />
                <NavItem view="INBOX" icon={Inbox} label="Inbox" count={inboxCount} />
                <NavItem view="DASHBOARD" icon={LayoutDashboard} label="分析" />
                <NavItem view="DONE_HISTORY" icon={CheckCircle2} label="履歴" />
            </nav>
        </>
    );
};

const MainContent: React.FC<{ onOpenUserMenu: () => void }> = ({ onOpenUserMenu }) => {
    const { currentView } = useStore();
    return (
        <main className="flex-1 h-screen overflow-hidden bg-slate-50 relative">
            {currentView === 'HOME' && <TodoView filter="ALL" onOpenUserMenu={onOpenUserMenu} />}
            {currentView === 'CALENDAR' && <CalendarView onOpenUserMenu={onOpenUserMenu} />}
            {currentView === 'INBOX' && <TodoView filter="INBOX" onOpenUserMenu={onOpenUserMenu} />}
            {currentView === 'DASHBOARD' && <DashboardView onOpenUserMenu={onOpenUserMenu} />}
            {currentView === 'DONE_HISTORY' && <DoneHistoryView onOpenUserMenu={onOpenUserMenu} />}
            {currentView === 'SETTINGS' && <SettingsView />}
        </main>
    );
};

export default function App() {
    const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

    return (
        <StoreProvider>
            <div className="flex h-screen w-full overflow-hidden">
                <Navigation onOpenUserMenu={() => setIsUserMenuOpen(true)} />
                <MainContent onOpenUserMenu={() => setIsUserMenuOpen(true)} />
                <EditPanel />
                <UserSidebar isOpen={isUserMenuOpen} onClose={() => setIsUserMenuOpen(false)} />
            </div>
        </StoreProvider>
    );
}