import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useStore } from '../context/StoreContext';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isToday, addMonths, subMonths, setYear, setMonth, getYear, getMonth, startOfDay, endOfDay, parseISO, compareDesc, subDays, isSaturday, isSunday, isWeekend, isSameMonth, subWeeks, differenceInDays, isWithinInterval, isBefore, isAfter, addDays, isTomorrow, startOfWeek, endOfWeek, isYesterday } from 'date-fns';
import { ja } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Check, Trash2, Mic, Loader2, CheckCircle2, Info, Search, Sparkles, Clock, ChevronDown, ChevronUp, AlertCircle, RotateCcw, HelpCircle, Plus, X, ListFilter, Wand2, Calendar as CalendarIcon, Minimize2, Maximize2, Inbox, ListTodo, Zap, ArrowDownCircle, ArrowRight, ArrowLeft, PieChart as PieChartIcon, Filter, Tag, CalendarDays, BarChart3, TrendingUp, Layers, Activity, CircleDashed, PlayCircle, CheckCircle, Target, MoreHorizontal, Edit2, Home, Map, Flag, RefreshCcw, Briefcase, LayoutDashboard, User } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from 'recharts';
import { processVoiceCommand, suggestHabitIdeas } from '../services/geminiService';
import { Task, TaskCategory, CategoryDef } from '../types';
import { v4 as uuidv4 } from 'uuid';

// --- Helpers ---
const getCategoryColorClass = (catName: string, categories: CategoryDef[]) => {
    const def = categories.find(c => c.name === catName);
    const color = def?.color || 'slate';
    
    return {
        bg: `bg-${color}-50`,
        text: `text-${color}-700`,
        badge: `bg-${color}-100 text-${color}-800`,
        border: `border-${color}-200`,
        bar: `bg-${color}-500`,
        ring: `text-${color}-500`,
        fill: COLOR_MAP[color] || '#64748b'
    };
};

const COLOR_MAP: Record<string, string> = {
    slate: '#64748b', red: '#ef4444', orange: '#f97316', amber: '#f59e0b', yellow: '#eab308', lime: '#84cc16',
    green: '#22c55e', emerald: '#10b981', teal: '#14b8a6', cyan: '#06b6d4', sky: '#0ea5e9', blue: '#3b82f6',
    indigo: '#6366f1', violet: '#8b5cf6', purple: '#a855f7', fuchsia: '#d946ef', pink: '#ec4899', rose: '#f43f5e'
};

const RingProgress: React.FC<{ percent: number; size?: number; stroke?: number; color?: string; showText?: boolean }> = ({ 
    percent, 
    size = 40, 
    stroke = 3, 
    color = "text-blue-500",
    showText = true
}) => {
    const radius = (size - stroke) / 2;
    const circumference = radius * 2 * Math.PI;
    const offset = circumference - (percent / 100) * circumference;

    return (
        <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
            <svg className="transform -rotate-90 w-full h-full">
                <circle cx={size/2} cy={size/2} r={radius} stroke="currentColor" strokeWidth={stroke} fill="transparent" className="text-slate-100" />
                <circle 
                    cx={size/2} cy={size/2} r={radius} 
                    stroke="currentColor" 
                    strokeWidth={stroke} 
                    fill="transparent" 
                    strokeDasharray={circumference} 
                    strokeDashoffset={offset} 
                    strokeLinecap="round"
                    className={`${color} transition-all duration-500 ease-out`}
                />
            </svg>
            {showText && <span className="absolute text-[9px] font-bold text-slate-600">{Math.round(percent)}%</span>}
        </div>
    );
};

export const SwipeableTaskItem: React.FC<{ 
    task: Task; 
    categories: CategoryDef[];
    depth?: number; 
    onToggle: (id: string) => void; 
    onDelete: (id: string) => void; 
    onClick: (id: string) => void;
    hasChildren?: boolean;
    subtaskProgress?: number;
    isExpanded?: boolean;
    onToggleExpand?: () => void;
    isLastChild?: boolean; 
    isHistory?: boolean; 
}> = ({ task, categories, depth = 0, onToggle, onDelete, onClick, hasChildren, subtaskProgress = 0, isExpanded, onToggleExpand, isLastChild, isHistory = false }) => {
    const [touchStart, setTouchStart] = useState<{x: number, y: number} | null>(null);
    const [offset, setOffset] = useState(0);
    const [isDragging, setIsDragging] = useState(false);
    const [isScrolling, setIsScrolling] = useState(false);
    const [isRevealed, setIsRevealed] = useState<'left' | 'right' | null>(null);
    const styles = getCategoryColorClass(task.category, categories);
    
    const onTouchStart = (e: React.TouchEvent) => { setTouchStart({x: e.targetTouches[0].clientX, y: e.targetTouches[0].clientY}); setIsDragging(false); setIsScrolling(false); };
    const onTouchMove = (e: React.TouchEvent) => {
        if (!touchStart) return;
        const diffX = e.targetTouches[0].clientX - touchStart.x, diffY = e.targetTouches[0].clientY - touchStart.y;
        if (!isDragging && !isScrolling) { if (Math.abs(diffY) > Math.abs(diffX)) { setIsScrolling(true); return; } else if (Math.abs(diffX) > 10) setIsDragging(true); }
        if (isScrolling) return;
        if (isDragging) { if(e.cancelable) e.preventDefault(); setOffset(Math.max(-250, Math.min(250, diffX + (isRevealed === 'right' ? 70 : isRevealed === 'left' ? -70 : 0)))); }
    };
    const onTouchEnd = () => {
        if (offset > 35) { setOffset(70); setIsRevealed('right'); } else if (offset < -35) { setOffset(-70); setIsRevealed('left'); } else { setOffset(0); setIsRevealed(null); }
        setTouchStart(null); setIsDragging(false); setIsScrolling(false);
    };

    return (
        <div className={`relative mb-2 select-none group ${isHistory ? 'border-b border-slate-100/50 pb-2 mb-2' : ''}`} style={{ touchAction: 'pan-y' }}>
            <div className={`absolute inset-0 rounded-2xl flex items-center justify-between overflow-hidden ${isRevealed === 'right' ? (task.completed ? 'bg-slate-500' : 'bg-emerald-500') : isRevealed === 'left' ? 'bg-red-500' : 'bg-gray-100'} transition-colors duration-300`}>
                <div className="flex items-center justify-start pl-4 w-1/2 h-full text-white font-bold cursor-pointer" onClick={() => onToggle(task.id)}>
                    <div className={`flex flex-col items-center gap-1 transition-opacity ${offset > 0 ? 'opacity-100' : 'opacity-0'}`}>
                        <div className="bg-white/20 p-2 rounded-full">{(task.completed || isHistory) ? <RotateCcw size={20}/> : <Check size={20}/>}</div>
                        <span className="text-[10px]">{(task.completed || isHistory) ? '戻す' : '完了'}</span>
                    </div>
                </div>
                <div className="flex items-center justify-end pr-4 w-1/2 h-full text-white font-bold cursor-pointer" onClick={() => { if(window.confirm('削除しますか？')) onDelete(task.id); }}>
                    <div className={`flex flex-col items-center gap-1 transition-opacity ${offset < 0 ? 'opacity-100' : 'opacity-0'}`}>
                        <div className="bg-white/20 p-2 rounded-full"><Trash2 size={20}/></div>
                        <span className="text-[10px]">削除</span>
                    </div>
                </div>
            </div>
            <div 
                className={`relative bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex items-center gap-4 transition-transform ${isDragging ? 'duration-0' : 'duration-300'} ${task.completed ? 'opacity-60' : ''}`}
                style={{ transform: `translateX(${offset}px)` }}
                onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}
                onClick={() => onClick(task.id)}
            >
                <div className="shrink-0 cursor-pointer" onClick={(e) => { e.stopPropagation(); onToggle(task.id); }}>
                    {hasChildren && !isHistory ? <RingProgress percent={subtaskProgress} size={28} /> : (
                        <div className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-all ${task.completed ? 'bg-emerald-500 border-emerald-500' : 'border-slate-300 hover:border-emerald-400'}`}>
                            {task.completed && <Check size={16} className="text-white" strokeWidth={4} />}
                        </div>
                    )}
                </div>
                <div className="flex-1 min-w-0">
                    <h3 className={`font-bold text-slate-800 text-base leading-tight truncate ${task.completed ? 'line-through decoration-slate-400 text-slate-400' : ''}`}>{task.title}</h3>
                    <div className="flex items-center flex-wrap gap-3 text-xs mt-1">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${styles.badge}`}>{task.category}</span>
                        {task.dueDate && !isHistory && <span className="text-slate-500 font-medium flex items-center gap-1"><Clock size={12}/>{format(task.dueDate, 'MM/dd')}</span>}
                        {isHistory && task.completedAt && <span className="text-slate-400 flex items-center gap-1"><CheckCircle2 size={10}/>{format(task.completedAt, 'MM/dd')}</span>}
                    </div>
                </div>
                {hasChildren && onToggleExpand && !isHistory && (
                    <button onClick={(e) => { e.stopPropagation(); onToggleExpand(); }} className="p-1 text-slate-400 hover:bg-slate-50 rounded-full transition-colors">
                        {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </button>
                )}
            </div>
        </div>
    );
};

const TaskNode: React.FC<{ 
    task: Task; 
    allTasks: Task[];
    categories: CategoryDef[];
    depth?: number;
    onToggle: (id: string) => void; 
    onDelete: (id: string) => void;
    onClick: (id: string) => void;
    isLastChild?: boolean;
    isHistory?: boolean;
}> = ({ task, allTasks, categories, depth = 0, onToggle, onDelete, onClick, isLastChild = false, isHistory = false }) => {
    const [isExpanded, setIsExpanded] = useState(true);
    const children = allTasks.filter(t => t.parentId === task.id);
    const progress = children.length > 0 ? (children.filter(c => c.completed).length / children.length) * 100 : (task.completed ? 100 : 0);
    return (
        <div className="relative">
            <SwipeableTaskItem 
                task={task} categories={categories} depth={depth} onToggle={onToggle} onDelete={onDelete} onClick={onClick} hasChildren={children.length > 0} subtaskProgress={progress} isExpanded={isExpanded} onToggleExpand={() => setIsExpanded(!isExpanded)} isHistory={isHistory}
            />
            {children.length > 0 && isExpanded && !isHistory && (
                <div className="mt-1 pl-4 space-y-1">
                    {children.map((child, index) => (
                        <div key={child.id} className="flex">
                            <div className="w-4 relative flex-shrink-0">
                                <div className={`absolute left-0 w-0.5 bg-slate-200 ${index === children.length - 1 ? 'h-5' : 'h-full'} top-0`}></div>
                                <div className="absolute top-5 left-0 w-3 h-0.5 bg-slate-200"></div>
                            </div>
                            <div className="flex-1 min-w-0">
                                <TaskNode task={child} allTasks={allTasks} categories={categories} depth={depth + 1} onToggle={onToggle} onDelete={onDelete} onClick={onClick} isLastChild={index === children.length - 1} />
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

const MonthBlock: React.FC<{ date: Date; selectedDate: Date; onSelect: (d: Date) => void; tasks: Task[]; categories: CategoryDef[] }> = ({ date, selectedDate, onSelect, tasks, categories }) => {
    const days = eachDayOfInterval({ start: startOfWeek(startOfMonth(date)), end: endOfWeek(endOfMonth(date)) });
    return (
        <div className="mb-0" data-month={format(date, 'yyyy-MM')}>
            <h3 className="text-sm font-bold text-slate-500 mb-0 px-4 py-2 sticky top-0 bg-slate-50/95 backdrop-blur-sm z-10 border-b border-slate-200">{format(date, 'yyyy年 M月')}</h3>
            <div className="grid grid-cols-7 bg-white border-l border-t border-slate-200">
                {days.map(day => {
                    const isCurrentMonth = isSameMonth(day, date);
                    const isSelected = isSameDay(day, selectedDate);
                    const dayTasks = tasks.filter(t => t.dueDate && isSameDay(t.dueDate, day));
                    let dayColor = isCurrentMonth ? "text-slate-700" : "text-slate-300";
                    if (isCurrentMonth) { if (isSunday(day)) dayColor = "text-red-500"; if (isSaturday(day)) dayColor = "text-blue-500"; }
                    return (
                        <div key={day.toString()} onClick={() => onSelect(day)} className={`border-r border-b border-slate-200 min-h-[70px] flex flex-col items-center justify-start py-1 cursor-pointer transition-all ${isSelected ? 'bg-brand-50' : 'hover:bg-slate-50'} ${!isCurrentMonth ? 'bg-slate-50/50' : ''}`}>
                            <div className={`w-6 h-6 flex items-center justify-center rounded-full text-xs mb-1 ${isToday(day) ? 'bg-brand-600 text-white font-bold' : isSelected ? 'bg-brand-200 text-brand-800' : dayColor}`}>{format(day, 'd')}</div>
                            <div className="grid grid-cols-5 gap-0.5 px-0.5">
                                {dayTasks.map(t => <div key={t.id} className={`w-1.5 h-1.5 rounded-full ${t.completed ? 'opacity-30' : ''}`} style={{ backgroundColor: COLOR_MAP[categories.find(c => c.name === t.category)?.color || 'slate'] }} />)}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

// Added RangePicker component to fix "Cannot find name 'RangePicker'" error.
const RangePicker: React.FC<{ 
    startDate: Date | null; 
    endDate: Date | null; 
    onChange: (start: Date, end: Date | null) => void; 
    onClose: () => void 
}> = ({ startDate, endDate, onChange, onClose }) => {
    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                    <h3 className="font-bold text-slate-700 flex items-center gap-2">
                        <CalendarIcon size={18} className="text-brand-500"/> 
                        期間を選択
                    </h3>
                    <button onClick={onClose} className="p-1 hover:bg-slate-200 rounded-full">
                        <X size={20}/>
                    </button>
                </div>
                <div className="p-6 space-y-4">
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">開始日</label>
                        <input 
                            type="date" 
                            value={startDate ? format(startDate, 'yyyy-MM-dd') : ''} 
                            onChange={(e) => {
                                const d = e.target.value ? new Date(e.target.value) : null;
                                if (d) onChange(d, endDate);
                            }}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">終了日</label>
                        <input 
                            type="date" 
                            value={endDate ? format(endDate, 'yyyy-MM-dd') : ''} 
                            onChange={(e) => {
                                const d = e.target.value ? new Date(e.target.value) : null;
                                if (startDate) onChange(startDate, d);
                            }}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                        />
                    </div>
                </div>
                <div className="p-4 bg-slate-50 border-t border-slate-100">
                    <button 
                        onClick={onClose}
                        className="w-full py-3 bg-slate-800 text-white rounded-xl font-bold hover:bg-slate-700 active:scale-95 transition-all"
                    >
                        決定
                    </button>
                </div>
            </div>
        </div>
    );
};

export const CalendarView: React.FC<{ onOpenUserMenu?: () => void }> = ({ onOpenUserMenu }) => {
    const { tasks, openTaskDetail, settings, openTaskCreator, toggleTaskCompletion, deleteTask } = useStore();
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [headerDate, setHeaderDate] = useState(new Date());
    const [sheetState, setSheetState] = useState<'min' | 'mid' | 'max'>('min');
    const [sheetHeight, setSheetHeight] = useState<number>(80);
    const [isDragging, setIsDragging] = useState(false);
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const todayRef = useRef<HTMLDivElement>(null);
    const dragStartY = useRef(0);
    const dragStartHeight = useRef(0);

    const months = useMemo(() => Array.from({length: 37}, (_, i) => addMonths(startOfMonth(new Date()), i - 12)), []);
    const selectedDateTasks = useMemo(() => tasks.filter(t => t.dueDate && isSameDay(t.dueDate, selectedDate)).sort((a,b) => a.completed === b.completed ? 0 : a.completed ? 1 : -1), [tasks, selectedDate]);

    useEffect(() => {
        const observer = new IntersectionObserver(es => es.forEach(e => {
            if (e.isIntersecting) { const ds = e.target.getAttribute('data-month'); if (ds) setHeaderDate(parseISO(ds)); }
        }), { root: scrollContainerRef.current, threshold: 0.5 });
        document.querySelectorAll('[data-month]').forEach(el => observer.observe(el));
        return () => observer.disconnect();
    }, [months]);

    useEffect(() => {
        const scroll = () => todayRef.current?.scrollIntoView({ behavior: 'auto', block: 'center' });
        scroll(); setTimeout(scroll, 100);
    }, []);

    const handleTodayClick = () => {
        const today = new Date();
        const sameDay = isSameDay(today, selectedDate);
        setSelectedDate(today);
        document.querySelector(`[data-month="${format(today, 'yyyy-MM')}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        
        if (sameDay) {
            // Already on today: toggle between mid and min
            setSheetState(prev => prev === 'min' ? 'mid' : 'min');
        } else {
            // New selection: open to mid
            setSheetState('mid');
        }
    };

    const handleDateSelect = (d: Date) => {
        if (isSameDay(d, selectedDate)) {
            // Already selected: toggle between mid and min
            setSheetState(prev => prev === 'min' ? 'mid' : 'min');
        } else {
            // New selection: open to mid
            setSelectedDate(d);
            setSheetState('mid');
        }
    };

    useEffect(() => {
        if (!isDragging) {
            const h = window.innerHeight;
            setSheetHeight(sheetState === 'min' ? 80 : sheetState === 'mid' ? h * 0.5 : h * 0.92);
        }
    }, [sheetState, isDragging]);

    const onTouchMove = (e: React.TouchEvent) => {
        const deltaY = dragStartY.current - e.touches[0].clientY;
        const newH = dragStartHeight.current + deltaY;
        if (newH >= 80 && newH <= window.innerHeight * 0.95) setSheetHeight(newH);
    };
    
    const onTouchEnd = () => {
        setIsDragging(false);
        const h = sheetHeight, wh = window.innerHeight;
        if (h < wh * 0.25) setSheetState('min');
        else if (h < wh * 0.75) setSheetState('mid');
        else setSheetState('max');
    };

    const incompleteCount = selectedDateTasks.filter(t => !t.completed).length;
    const completedCount = selectedDateTasks.length - incompleteCount;

    return (
        <div className="flex flex-col h-full bg-slate-50 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200 p-3 flex items-center justify-between shadow-sm">
                <div className="flex items-center gap-1 font-bold text-xl text-slate-800">
                    <select value={getYear(headerDate)} onChange={e => setHeaderDate(setYear(headerDate, parseInt(e.target.value)))} className="appearance-none bg-transparent outline-none cursor-pointer pr-1">
                        {Array.from({length: 5}, (_, i) => getYear(new Date()) - 2 + i).map(y => <option key={y} value={y}>{y}年</option>)}
                    </select>
                    <select value={getMonth(headerDate)} onChange={e => setHeaderDate(setMonth(headerDate, parseInt(e.target.value)))} className="appearance-none bg-transparent outline-none cursor-pointer">
                        {Array.from({length: 12}, (_, i) => i).map(m => <option key={m} value={m}>{m + 1}月</option>)}
                    </select>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={handleTodayClick} className="px-5 py-2 bg-slate-800 text-white text-sm font-bold rounded-full shadow-lg active:scale-95 transition-transform">今日</button>
                    {onOpenUserMenu && <button onClick={onOpenUserMenu} className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center text-slate-600 md:hidden"><User size={20}/></button>}
                </div>
            </div>
            <div className="absolute top-[64px] left-0 right-0 z-20 bg-slate-50 border-b border-slate-200 grid grid-cols-7 py-1.5 text-center text-[10px] font-bold text-slate-400">
                <span className="text-red-500">日</span><span>月</span><span>火</span><span>水</span><span>木</span><span>金</span><span className="text-blue-500">土</span>
            </div>
            <div ref={scrollContainerRef} className="absolute inset-0 overflow-y-auto pt-[90px] pb-[100px]">
                {months.map(m => <div key={m.toString()} ref={isSameMonth(m, new Date()) ? todayRef : null}><MonthBlock date={m} selectedDate={selectedDate} onSelect={handleDateSelect} tasks={tasks} categories={settings.categories} /></div>)}
            </div>

            {/* Bottom Sheet - UI Fixed */}
            <div 
                className={`absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl shadow-[0_-8px_30px_rgba(0,0,0,0.12)] flex flex-col z-30 overflow-hidden ${isDragging ? '' : 'transition-all duration-300'}`}
                style={{ height: `${sheetHeight}px`, touchAction: 'none' }}
            >
                {/* Fixed Header Section (Non-overlapping) */}
                <div className="bg-white shrink-0 border-b border-slate-100 pb-2">
                    {/* Independent Drag Handle Row */}
                    <div 
                        className="w-full flex justify-center pt-3 pb-3 cursor-grab active:cursor-grabbing"
                        onTouchStart={e => { dragStartY.current = e.touches[0].clientY; dragStartHeight.current = sheetHeight; setIsDragging(true); }}
                        onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}
                    >
                        <div className="w-12 h-1.5 bg-slate-200 rounded-full" />
                    </div>
                    
                    {/* Information Row */}
                    <div className="px-6 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <h3 className="font-bold text-slate-800 text-lg leading-none">{format(selectedDate, 'M/d (E)', {locale: ja})}</h3>
                            <button 
                                onClick={e => { e.stopPropagation(); openTaskCreator({ dueDate: selectedDate }); }} 
                                className="flex items-center gap-1 text-xs font-bold bg-brand-50 text-brand-600 px-3 py-1.5 rounded-full hover:bg-brand-100 active:scale-95 transition-all"
                            >
                                <Plus size={14}/>追加
                            </button>
                        </div>
                        <div className="flex items-center gap-2">
                            {sheetState !== 'min' && (
                                <button 
                                    onClick={e => { e.stopPropagation(); setSheetState('min'); }} 
                                    className="p-2 bg-slate-50 text-slate-400 rounded-full hover:bg-slate-100 hover:text-slate-600 active:scale-90 transition-all border border-slate-100"
                                    title="閉じる"
                                >
                                    <ChevronDown size={20}/>
                                </button>
                            )}
                            {sheetState === 'min' && (
                                <button 
                                    onClick={e => { e.stopPropagation(); setSheetState('mid'); }} 
                                    className="p-2 bg-slate-50 text-slate-400 rounded-full hover:bg-slate-100 hover:text-slate-600 active:scale-90 transition-all border border-slate-100"
                                    title="開く"
                                >
                                    <ChevronUp size={20}/>
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Content Area */}
                <div className="flex-1 overflow-y-auto p-4 bg-slate-50" onTouchStart={e => e.stopPropagation()}>
                    <div className="max-w-xl mx-auto space-y-3 pb-24">
                        {selectedDateTasks.length === 0 ? (
                            <div className="text-center py-12 text-slate-400 text-sm flex flex-col items-center gap-2 opacity-50">
                                <CalendarDays size={32}/>
                                <p>この日の予定はありません</p>
                            </div>
                        ) : selectedDateTasks.map(t => (
                            <TaskNode 
                                key={t.id} 
                                task={t} 
                                allTasks={tasks} 
                                categories={settings.categories} 
                                onToggle={toggleTaskCompletion} 
                                onDelete={deleteTask} 
                                onClick={openTaskDetail} 
                            />
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export const TodoView: React.FC<{ filter: 'INBOX' | 'ALL', onOpenUserMenu?: () => void }> = ({ filter, onOpenUserMenu }) => {
    const { tasks, habits, toggleTaskCompletion, deleteTask, openTaskDetail, settings, openTaskCreator, toggleHabit, deleteHabit, addHabit } = useStore();
    const [homeFilter, setHomeFilter] = useState<'ALL' | 'TODAY' | 'TOMORROW' | 'WEEK' | 'RANGE'>('ALL');
    const [dateRange, setDateRange] = useState<{start: Date|null, end: Date|null}>({ start: null, end: null });
    const [showRangePicker, setShowRangePicker] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

    const filteredTasks = useMemo(() => {
        let base = filter === 'INBOX' ? tasks.filter(t => !t.completed && !t.dueDate && !t.parentId) : tasks.filter(t => !t.completed && t.dueDate && !t.parentId);
        if (searchQuery.trim()) base = base.filter(t => t.title.toLowerCase().includes(searchQuery.toLowerCase()));
        if (selectedCategory !== 'ALL') base = base.filter(t => t.category === selectedCategory);
        if (filter !== 'INBOX') {
            const today = startOfDay(new Date());
            switch (homeFilter) {
                case 'TODAY': return base.filter(t => isSameDay(t.dueDate!, today));
                case 'TOMORROW': return base.filter(t => isTomorrow(t.dueDate!));
                case 'WEEK': return base.filter(t => isWithinInterval(t.dueDate!, { start: today, end: endOfWeek(today) }));
                case 'RANGE': return dateRange.start && dateRange.end ? base.filter(t => isWithinInterval(t.dueDate!, { start: dateRange.start!, end: dateRange.end! })) : base;
                default: return base.sort((a,b) => a.dueDate!.getTime() - b.dueDate!.getTime());
            }
        }
        return base;
    }, [tasks, filter, homeFilter, dateRange, searchQuery, selectedCategory]);

    const groups = useMemo(() => {
        if(filter === 'INBOX' || homeFilter !== 'ALL' || searchQuery || selectedCategory !== 'ALL') return null;
        const today = startOfDay(new Date());
        const overdue: Task[] = [], todayTasks: Task[] = [], tomorrow: Task[] = [], later: Task[] = [];
        filteredTasks.forEach(t => {
            const d = startOfDay(t.dueDate!);
            const diff = differenceInDays(d, today);
            if(diff < 0) overdue.push(t); else if(diff === 0) todayTasks.push(t); else if(diff === 1) tomorrow.push(t); else later.push(t);
        });
        return { overdue, today: todayTasks, tomorrow, later };
    }, [filteredTasks, filter, homeFilter, searchQuery, selectedCategory]);

    const handleRangeChange = (s: Date, e: Date | null) => {
        setDateRange({ start: s, end: e });
        if(s && e) setHomeFilter('RANGE');
    };

    return (
        <div className="flex flex-col h-full bg-slate-50">
            <div className="px-4 pt-12 pb-2 bg-white border-b border-slate-100 flex flex-col gap-4 shrink-0 z-20 sticky top-0">
                <div className="flex items-center justify-between">
                    <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">{filter === 'INBOX' ? <Inbox className="text-slate-400"/> : <Home className="text-brand-500"/>}{filter === 'INBOX' ? 'インボックス' : 'ホーム'}</h1>
                    {onOpenUserMenu && <button onClick={onOpenUserMenu} className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center text-slate-600 md:hidden"><User size={20}/></button>}
                </div>
                {filter === 'ALL' && (
                    <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-2">
                        {['ALL', 'TODAY', 'TOMORROW', 'WEEK', 'RANGE'].map(id => (
                            <button key={id} onClick={() => id === 'RANGE' ? setShowRangePicker(true) : setHomeFilter(id as any)} className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors ${homeFilter === id ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'}`}>{id === 'RANGE' ? (dateRange.start ? `${format(dateRange.start, 'M/d')}...` : '期間指定') : id === 'ALL' ? 'すべて' : id === 'TODAY' ? '今日' : id === 'TOMORROW' ? '明日' : '今週'}</button>
                        ))}
                    </div>
                )}
                <div className="flex gap-2 pb-2">
                    <div className="relative flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input type="text" placeholder="タスクを検索..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 outline-none" /></div>
                    <div className="relative"><select value={selectedCategory} onChange={e => setSelectedCategory(e.target.value)} className="appearance-none bg-white border border-slate-200 text-slate-700 py-2 pl-3 pr-8 rounded-xl text-sm font-bold focus:ring-2 focus:ring-brand-500 outline-none"><option value="ALL">全カテゴリ</option>{settings.categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}</select><ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/></div>
                </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-6 pb-24">
                {filter === 'ALL' && habits.length > 0 && homeFilter === 'ALL' && !searchQuery && selectedCategory === 'ALL' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {habits.map(habit => (
                            <div key={habit.id} className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm flex items-center justify-between group">
                                <div className="flex items-center gap-3">
                                    <button onClick={() => toggleHabit(habit.id)} className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${(habit.lastCompleted && isToday(habit.lastCompleted)) ? 'bg-emerald-500 text-white' : 'bg-slate-50 text-slate-300 hover:bg-emerald-100 hover:text-emerald-500'}`}>{(habit.lastCompleted && isToday(habit.lastCompleted)) ? <Check size={16}/> : <CircleDashed size={18}/>}</button>
                                    <div><div className={`text-sm font-bold ${(habit.lastCompleted && isToday(habit.lastCompleted)) ? 'text-slate-400 line-through' : 'text-slate-700'}`}>{habit.title}</div><div className="text-[10px] text-slate-400 flex items-center gap-1"><Zap size={10} className="text-orange-400" />{habit.streak}日</div></div>
                                </div>
                                <button onClick={() => deleteHabit(habit.id)} className="text-slate-300 hover:text-red-400 p-1 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={14}/></button>
                            </div>
                        ))}
                    </div>
                )}
                <div className="space-y-4">
                    {groups ? (
                        <>
                            {groups.overdue.length > 0 && <section><div className="text-xs font-bold text-red-500 mb-2 px-1">期限切れ</div>{groups.overdue.map(t => <TaskNode key={t.id} task={t} allTasks={tasks} categories={settings.categories} onToggle={toggleTaskCompletion} onDelete={deleteTask} onClick={openTaskDetail}/>)}</section>}
                            <section><div className="text-xs font-bold text-orange-500 mb-2 px-1">今日</div>{groups.today.map(t => <TaskNode key={t.id} task={t} allTasks={tasks} categories={settings.categories} onToggle={toggleTaskCompletion} onDelete={deleteTask} onClick={openTaskDetail}/>)}</section>
                            {groups.tomorrow.length > 0 && <section><div className="text-xs font-bold text-amber-500 mb-2 px-1">明日</div>{groups.tomorrow.map(t => <TaskNode key={t.id} task={t} allTasks={tasks} categories={settings.categories} onToggle={toggleTaskCompletion} onDelete={deleteTask} onClick={openTaskDetail}/>)}</section>
                            {groups.later.length > 0 && <section><div className="text-xs font-bold text-slate-500 mb-2 px-1">以降</div>{groups.later.map(t => <TaskNode key={t.id} task={t} allTasks={tasks} categories={settings.categories} onToggle={toggleTaskCompletion} onDelete={deleteTask} onClick={openTaskDetail}/>)}</section>
                        </>
                    ) : (filteredTasks.length === 0 ? <div className="text-center py-20 text-slate-400">タスクは見つかりませんでした</div> : filteredTasks.map(t => <TaskNode key={t.id} task={t} allTasks={tasks} categories={settings.categories} onToggle={toggleTaskCompletion} onDelete={deleteTask} onClick={openTaskDetail}/>))}
                </div>
            </div>
            {showRangePicker && <RangePicker startDate={dateRange.start} endDate={dateRange.end} onChange={handleRangeChange} onClose={() => setShowRangePicker(false)} />}
        </div>
    );
};

export const DashboardView: React.FC<{ onOpenUserMenu?: () => void }> = ({ onOpenUserMenu }) => {
    const { tasks, openTaskDetail, settings } = useStore();
    const activeTasks = useMemo(() => tasks.filter(t => !t.completed), [tasks]);
    const overdueCount = activeTasks.filter(t => t.dueDate && isBefore(startOfDay(t.dueDate), startOfDay(new Date()))).length;
    const todayCount = activeTasks.filter(t => t.dueDate && isToday(t.dueDate)).length;
    const inboxCount = activeTasks.filter(t => !t.dueDate && !t.parentId).length;
    const stats = useMemo(() => Array.from({length: 7}, (_, i) => {
        const d = subDays(new Date(), i);
        return { name: format(d, 'M/d'), count: tasks.filter(t => t.completedAt && isSameDay(t.completedAt, d)).length };
    }).reverse(), [tasks]);
    const projects = useMemo(() => tasks.filter(t => !t.parentId && (t.children?.length > 0) && !t.completed).map(p => {
        const children = tasks.filter(c => c.parentId === p.id), done = children.filter(c => c.completed).length;
        return { ...p, percent: Math.round((done / children.length) * 100), stats: `${done}/${children.length}` };
    }), [tasks]);

    return (
        <div className="flex flex-col h-full bg-slate-50">
            <div className="px-4 pt-12 pb-4 bg-white border-b border-slate-100 sticky top-0 z-20 flex items-center justify-between">
                <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2"><LayoutDashboard className="text-brand-500"/> 分析</h1>
                {onOpenUserMenu && <button onClick={onOpenUserMenu} className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center text-slate-600 md:hidden"><User size={20}/></button>}
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-6 pb-24">
                <div className="bg-slate-900 rounded-2xl p-6 text-white shadow-xl">
                    <h2 className="text-xs font-bold text-slate-400 mb-1 tracking-wider uppercase">抱えているタスク総数</h2>
                    <div className="flex items-baseline gap-2 mb-6"><span className="text-5xl font-bold tracking-tighter">{activeTasks.length}</span><span className="text-sm opacity-60 font-bold">件</span></div>
                    <div className="grid grid-cols-3 gap-3">
                        <div className="bg-slate-800/50 rounded-xl p-3 text-center border border-slate-700/50 transition-colors hover:bg-slate-800"><span className="block text-2xl font-bold text-red-400">{overdueCount}</span><span className="text-[10px] text-slate-400 font-bold">期限切れ</span></div>
                        <div className="bg-slate-800/50 rounded-xl p-3 text-center border border-slate-700/50 transition-colors hover:bg-slate-800"><span className="block text-2xl font-bold text-orange-400">{todayCount}</span><span className="text-[10px] text-slate-400 font-bold">今日</span></div>
                        <div className="bg-slate-800/50 rounded-xl p-3 text-center border border-slate-700/50 transition-colors hover:bg-slate-800"><span className="block text-2xl font-bold text-slate-400">{inboxCount}</span><span className="text-[10px] text-slate-400 font-bold">未定</span></div>
                    </div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                    <h3 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2"><Activity size={16} className="text-brand-500"/> 週間アクティビティ</h3>
                    <div className="h-40 w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={stats}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9"/><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10}}/><YAxis hide/><Tooltip contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)'}}/><Bar dataKey="count" fill="#0ea5e9" radius={[4, 4, 0, 0]} barSize={24} /></BarChart></ResponsiveContainer></div>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <h2 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2"><Briefcase size={16} className="text-brand-500"/> プロジェクト進捗</h2>
                    <div className="space-y-4">
                        {projects.length === 0 ? <p className="text-center text-slate-400 text-xs py-4">進行中のプロジェクトはありません</p> : projects.map(p => (
                            <div key={p.id} onClick={() => openTaskDetail(p.id)} className="cursor-pointer group">
                                <div className="flex justify-between items-center mb-2"><span className="text-sm font-bold text-slate-700 truncate group-hover:text-brand-600 transition-colors">{p.title}</span><span className="text-xs font-bold text-slate-400">{p.stats}</span></div>
                                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden"><div className="h-full rounded-full bg-brand-500 transition-all duration-700 ease-out" style={{ width: `${p.percent}%` }}/></div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export const DoneHistoryView: React.FC<{ onOpenUserMenu?: () => void }> = ({ onOpenUserMenu }) => {
    const { tasks, toggleTaskCompletion, deleteTask, openTaskDetail, settings } = useStore();
    const [searchQuery, setSearchQuery] = useState('');
    const [filterType, setFilterType] = useState<'ALL'|'TODAY'|'YESTERDAY'|'THIS_WEEK'|'LAST_WEEK'|'THIS_MONTH'|'RANGE'>('ALL');
    const [dateRange, setDateRange] = useState<{start: Date|null, end: Date|null}>({start: null, end: null});
    const [showRangePicker, setShowRangePicker] = useState(false);

    const completedTasks = useMemo(() => {
        let list = tasks.filter(t => t.completed && t.completedAt);
        if (searchQuery.trim()) list = list.filter(t => t.title.toLowerCase().includes(searchQuery.toLowerCase()));
        const today = new Date();
        switch (filterType) {
            case 'TODAY': list = list.filter(t => isSameDay(t.completedAt!, today)); break;
            case 'YESTERDAY': list = list.filter(t => isSameDay(t.completedAt!, subDays(today, 1))); break;
            case 'THIS_WEEK': list = list.filter(t => isWithinInterval(t.completedAt!, { start: startOfWeek(today), end: endOfWeek(today) })); break;
            case 'LAST_WEEK': list = list.filter(t => isWithinInterval(t.completedAt!, { start: startOfWeek(subWeeks(today, 1)), end: endOfWeek(subWeeks(today, 1)) })); break;
            case 'THIS_MONTH': list = list.filter(t => isSameMonth(t.completedAt!, today)); break;
            case 'RANGE': if (dateRange.start && dateRange.end) list = list.filter(t => isWithinInterval(t.completedAt!, { start: startOfDay(dateRange.start!), end: endOfDay(dateRange.end!) })); break;
        }
        return list.sort((a,b) => (b.completedAt!.getTime() - a.completedAt!.getTime()));
    }, [tasks, searchQuery, filterType, dateRange]);

    const grouped = useMemo(() => {
        const g: Record<string, Task[]> = {};
        completedTasks.forEach(t => { const k = format(t.completedAt!, 'yyyy-MM-dd'); if(!g[k]) g[k] = []; g[k].push(t); });
        return g;
    }, [completedTasks]);

    return (
        <div className="flex flex-col h-full bg-slate-50">
            <div className="px-4 pt-12 pb-2 bg-white border-b border-slate-100 sticky top-0 z-20">
                <div className="flex items-center justify-between">
                    <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2"><CheckCircle2 className="text-emerald-500"/> 履歴</h1>
                    {onOpenUserMenu && <button onClick={onOpenUserMenu} className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center text-slate-600 md:hidden"><User size={20}/></button>}
                </div>
                <div className="relative mt-4 mb-2"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input type="text" placeholder="履歴を検索..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500 outline-none" /></div>
                <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-2">
                    {['ALL', 'TODAY', 'YESTERDAY', 'THIS_WEEK', 'LAST_WEEK', 'THIS_MONTH', 'RANGE'].map(id => (
                        <button key={id} onClick={() => id === 'RANGE' ? setShowRangePicker(true) : setFilterType(id as any)} className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors ${filterType === id ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'}`}>{id === 'RANGE' ? (dateRange.start ? `${format(dateRange.start, 'M/d')}...` : '期間指定') : id === 'ALL' ? 'すべて' : id === 'TODAY' ? '今日' : id === 'YESTERDAY' ? '昨日' : id === 'THIS_WEEK' ? '今週' : id === 'LAST_WEEK' ? '先週' : '今月'}</button>
                    ))}
                </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-6 pb-24">
                {Object.keys(grouped).length === 0 ? <div className="text-center py-20 text-slate-400">完了したタスクはありません</div> : Object.keys(grouped).sort((a,b) => b.localeCompare(a)).map(dk => (
                    <section key={dk}>
                        <h3 className="text-xs font-bold text-slate-400 mb-2 sticky top-0 bg-slate-50/90 py-1 backdrop-blur-sm z-10">{isToday(parseISO(dk)) ? '今日' : isYesterday(parseISO(dk)) ? '昨日' : format(parseISO(dk), 'M月d日 (E)', { locale: ja })}</h3>
                        <div className="space-y-2">{grouped[dk].map(t => <TaskNode key={t.id} task={t} allTasks={tasks} categories={settings.categories} onToggle={toggleTaskCompletion} onDelete={deleteTask} onClick={openTaskDetail} isHistory={true}/>)}</div>
                    </section>
                ))}
            </div>
            {showRangePicker && <RangePicker startDate={dateRange.start} endDate={dateRange.end} onChange={(s, e) => { setDateRange({ start: s, end: e }); if(s && e) setFilterType('RANGE'); }} onClose={() => setShowRangePicker(false)} />}
        </div>
    );
};