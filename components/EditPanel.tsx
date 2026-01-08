import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { X, Play, Pause, Square, Sparkles, Clock, Calendar as CalIcon, Plus, ChevronRight, Loader2, CheckCircle2, Trash2, ArrowLeft, Save, Zap, Edit2, Check, Wand2, RotateCcw, Inbox, ArrowDownCircle, AlertCircle } from 'lucide-react';
import { suggestSubtasks, analyzeCategory, suggestTaskIdeas } from '../services/geminiService';
import { format, startOfDay, differenceInDays } from 'date-fns';
import { ja } from 'date-fns/locale';
import { Task, CategoryDef } from '../types';
import { v4 as uuidv4 } from 'uuid';

// --- Local Swipeable Row for Subtasks ---
const SwipeableSubtaskRow: React.FC<{
    item: { id: string; title: string; completed: boolean; dueDate: Date | null };
    onToggle: (id: string) => void;
    onDelete: (id: string) => void;
    onDetail: (id: string) => void;
    isNewMode: boolean;
}> = ({ item, onToggle, onDelete, onDetail, isNewMode }) => {
    const [touchStart, setTouchStart] = useState<number | null>(null);
    const [offset, setOffset] = useState(0);
    const [isRevealed, setIsRevealed] = useState<'left' | 'right' | null>(null);
    const revealThreshold = 60;

    const onTouchStart = (e: React.TouchEvent) => setTouchStart(e.targetTouches[0].clientX);
    const onTouchMove = (e: React.TouchEvent) => {
        if (touchStart === null) return;
        let diff = e.targetTouches[0].clientX - touchStart;
        if (isRevealed === 'right') diff += revealThreshold;
        if (isRevealed === 'left') diff -= revealThreshold;
        if (diff > 200) diff = 200; if (diff < -200) diff = -200;
        setOffset(diff);
    };
    const onTouchEnd = () => {
        if (touchStart === null) return;
        // Revised: No auto-complete on long swipe
        if (offset > revealThreshold/2) { 
            setOffset(revealThreshold); 
            setIsRevealed('right'); 
        }
        else if (offset < -revealThreshold/2) { 
            setOffset(-revealThreshold); 
            setIsRevealed('left'); 
        }
        else { 
            setOffset(0); 
            setIsRevealed(null); 
        }
        setTouchStart(null);
    };

    return (
        <div className="relative overflow-hidden mb-1 rounded-lg" style={{ touchAction: 'pan-y' }}>
            <div className={`absolute inset-0 flex items-center justify-between ${isRevealed === 'right' ? (item.completed ? 'bg-slate-500' : 'bg-emerald-500') : 'bg-red-500'} transition-colors`}>
                <div className="pl-3 text-white font-bold flex items-center" onClick={() => { onToggle(item.id); setOffset(0); setIsRevealed(null); }}>
                    {item.completed ? <RotateCcw size={18}/> : <Check size={18}/>}
                </div>
                <div className="pr-3 text-white font-bold flex items-center" onClick={() => { onDelete(item.id); setOffset(0); setIsRevealed(null); }}>
                    <Trash2 size={18}/>
                </div>
            </div>
            <div 
                className={`relative bg-white p-3 flex items-center hover:bg-slate-50 transition-transform duration-200 border border-slate-100 rounded-lg z-10`}
                style={{ transform: `translateX(${offset}px)` }}
                onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}
            >
                <button onClick={() => onToggle(item.id)} className="mr-3 text-slate-300 hover:text-emerald-500">
                    {item.completed ? <CheckCircle2 size={22} className="text-emerald-500" /> : <Square size={22} />}
                </button>
                <div className="flex-1 min-w-0 mr-2">
                    <div className={`text-sm font-medium ${item.completed ? 'text-slate-400 line-through' : 'text-slate-700'}`}>{item.title}</div>
                    {item.dueDate && <div className="text-[10px] text-slate-400 flex items-center gap-1"><Clock size={10}/> {format(item.dueDate, 'MM/dd')}</div>}
                </div>
                {!isNewMode && (
                    <button onClick={() => onDetail(item.id)} className="p-2 text-slate-400 hover:bg-brand-50 rounded-lg">
                        <ChevronRight size={18} />
                    </button>
                )}
            </div>
        </div>
    );
};

// --- Focus Mode Overlay ---
const FocusModeOverlay: React.FC<{ task: Partial<Task>; onClose: () => void; onComplete: () => void; onUpdateDuration: (seconds: number) => void }> = ({ task, onClose, onComplete, onUpdateDuration }) => {
    const [timeLeft, setTimeLeft] = useState(25 * 60);
    const [isActive, setIsActive] = useState(false);
    const [sessionDuration, setSessionDuration] = useState(25); // minutes
    const timerRef = useRef<number | null>(null);

    useEffect(() => {
        setTimeLeft(sessionDuration * 60);
        setIsActive(false);
    }, [sessionDuration]);

    useEffect(() => {
        if (isActive) {
            timerRef.current = window.setInterval(() => {
                setTimeLeft(prev => {
                    if (prev <= 0) {
                        setIsActive(false);
                        if (timerRef.current) clearInterval(timerRef.current);
                        new Audio('https://actions.google.com/sounds/v1/alarms/beep_short.ogg').play().catch(() => {});
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
        } else if (timerRef.current) {
            clearInterval(timerRef.current);
        }
        return () => { if (timerRef.current) clearInterval(timerRef.current); };
    }, [isActive]);

    // Save progress on close
    useEffect(() => {
        return () => {
            const elapsed = (sessionDuration * 60) - timeLeft;
            if (elapsed > 0) onUpdateDuration(elapsed);
        };
    }, []);

    const formatTime = (seconds: number) => {
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = seconds % 60;
        if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    const adjustTime = (minutes: number) => {
        if (isActive) return;
        const newDuration = Math.max(1, sessionDuration + minutes);
        setSessionDuration(newDuration);
    };

    return (
        <div className="absolute inset-0 z-50 bg-slate-900 text-white flex flex-col animate-in fade-in slide-in-from-bottom duration-300">
            <div className="p-4 flex justify-between items-center">
                <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-800"><X /></button>
                <span className="font-bold text-slate-400 text-sm tracking-widest">FOCUS MODE</span>
                <div className="w-10" />
            </div>

            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-12">
                <div>
                    <h2 className="text-2xl md:text-3xl font-bold mb-2">{task.title}</h2>
                    <p className="text-slate-400">{task.category} • {task.description || "集中しましょう！"}</p>
                </div>

                {/* Timer Display */}
                <div className="relative group">
                    <div className="text-[5rem] md:text-[8rem] font-mono font-bold leading-none tracking-tighter tabular-nums select-none transition-all">
                        {formatTime(timeLeft)}
                    </div>
                    {/* Timer Adjusters (Only when paused) */}
                    {!isActive && (
                        <div className="grid grid-cols-4 gap-2 mt-6 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => adjustTime(-60)} className="px-2 py-1 bg-slate-800 rounded text-xs">-1h</button>
                            <button onClick={() => adjustTime(-5)} className="px-2 py-1 bg-slate-800 rounded text-xs">-5m</button>
                            <button onClick={() => adjustTime(+5)} className="px-2 py-1 bg-slate-800 rounded text-xs">+5m</button>
                            <button onClick={() => adjustTime(+60)} className="px-2 py-1 bg-slate-800 rounded text-xs">+1h</button>
                            <div className="col-span-4 flex justify-center gap-2 mt-1">
                                <button onClick={() => adjustTime(-1)} className="px-2 py-1 bg-slate-800 rounded text-xs">-1m</button>
                                <button onClick={() => adjustTime(+1)} className="px-2 py-1 bg-slate-800 rounded text-xs">+1m</button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Controls */}
                <div className="flex items-center gap-6">
                    <button 
                        onClick={() => setIsActive(!isActive)}
                        className={`w-20 h-20 rounded-full flex items-center justify-center transition-all transform active:scale-95 shadow-xl ${isActive ? 'bg-red-500 hover:bg-red-600' : 'bg-emerald-500 hover:bg-emerald-600'}`}
                    >
                        {isActive ? <Pause size={32} fill="white" /> : <Play size={32} fill="white" className="ml-2" />}
                    </button>
                </div>
            </div>

            <div className="p-8">
                 <button 
                    onClick={onComplete}
                    className="w-full py-4 bg-slate-800 rounded-2xl font-bold text-emerald-400 hover:bg-slate-700 hover:text-emerald-300 transition-colors flex items-center justify-center gap-2"
                >
                    <CheckCircle2 /> タスクを完了して終了
                </button>
            </div>
        </div>
    );
};

// --- Suggestions Modal ---
const SuggestionModal: React.FC<{ 
    title: string;
    suggestions: string[]; 
    onClose: () => void; 
    onConfirm: (selected: string[]) => void;
    onRegenerate: () => void;
    isLoading: boolean;
    multiSelect?: boolean;
}> = ({ title, suggestions, onClose, onConfirm, onRegenerate, isLoading, multiSelect = true }) => {
    const [selected, setSelected] = useState<Set<number>>(multiSelect ? new Set(suggestions.map((_, i) => i)) : new Set());

    const toggle = (index: number) => {
        if (!multiSelect) {
            setSelected(new Set([index]));
            return;
        }
        const next = new Set(selected);
        if (next.has(index)) next.delete(index);
        else next.add(index);
        setSelected(next);
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                    <h3 className="font-bold text-slate-700 flex items-center gap-2"><Sparkles className="text-violet-500" size={18}/> {title}</h3>
                    <button onClick={onClose} className="p-1 hover:bg-slate-200 rounded-full"><X size={20}/></button>
                </div>
                <div className="p-4 max-h-[60vh] overflow-y-auto space-y-2">
                    {suggestions.map((s, i) => (
                        <div key={i} onClick={() => toggle(i)} className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${selected.has(i) ? 'border-violet-500 bg-violet-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                            <div className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center ${selected.has(i) ? 'bg-violet-500 border-violet-500' : 'border-slate-300 bg-white'}`}>
                                {selected.has(i) && <Check size={14} className="text-white"/>}
                            </div>
                            <span className="text-sm text-slate-700">{s}</span>
                        </div>
                    ))}
                </div>
                <div className="p-4 border-t border-slate-100 flex gap-3">
                    <button 
                        onClick={onRegenerate}
                        disabled={isLoading}
                        className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 text-slate-600 font-bold text-sm hover:bg-slate-50 flex items-center justify-center gap-2"
                    >
                        {isLoading ? <Loader2 className="animate-spin"/> : <RotateCcw size={16}/>} 別の案
                    </button>
                    <button 
                        onClick={() => onConfirm(suggestions.filter((_, i) => selected.has(i)))}
                        disabled={selected.size === 0}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-violet-600 text-white font-bold text-sm hover:bg-violet-700 shadow-lg shadow-violet-200 disabled:opacity-50"
                    >
                        決定 ({selected.size})
                    </button>
                </div>
            </div>
        </div>
    );
};

// --- Main Edit Panel ---
export const EditPanel: React.FC = () => {
  const { isDetailOpen, closeTaskDetail, selectedTaskId, tasks, addTask, updateTask, deleteTask, openTaskDetail, settings, toggleTaskCompletion, newTaskInit, showNotification } = useStore();
  
  // Local state for "Draft" mode
  const [draft, setDraft] = useState<Partial<Task>>({});
  const [localSubtasks, setLocalSubtasks] = useState<{id: string, title: string, completed: boolean, dueDate: Date|null}[]>([]);
  const [manualSubtask, setManualSubtask] = useState('');
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [showFocusMode, setShowFocusMode] = useState(false);
  const [showInboxPicker, setShowInboxPicker] = useState(false);
  
  // AI Suggestions State
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [suggestionType, setSuggestionType] = useState<'SUBTASK' | 'TITLE'>('SUBTASK');
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [isAnalyzingCat, setIsAnalyzingCat] = useState(false);

  // Initialize state when panel opens
  useEffect(() => {
      if (!isDetailOpen) {
          setDraft({});
          setLocalSubtasks([]);
          setShowFocusMode(false);
          setAiSuggestions([]);
          setShowReviewModal(false);
          setShowInboxPicker(false);
          return;
      }

      if (selectedTaskId === 'new') {
          // Create Mode
          setDraft({
              title: '',
              category: 'Personal', // Default fallback
              dueDate: null, // Default null as requested
              description: '',
              completed: false,
              timeSpent: 0,
              createdAt: new Date(),
              ...newTaskInit // Merge initial data if any
          });
          setLocalSubtasks([]);
      } else if (selectedTaskId) {
          // Edit Mode
          const existing = tasks.find(t => t.id === selectedTaskId);
          if (existing) {
              setDraft({ ...existing });
              // Hydrate subtasks from task list
              const children = tasks.filter(t => t.parentId === existing.id).map(t => ({
                  id: t.id, title: t.title, completed: t.completed, dueDate: t.dueDate
              }));
              setLocalSubtasks(children);
          }
      }
  }, [isDetailOpen, selectedTaskId, tasks, newTaskInit]);

  // Urgency Calculation for Detail View
  const urgency = useMemo(() => {
      if (!draft.dueDate || draft.completed) return null;
      const today = startOfDay(new Date());
      const target = startOfDay(draft.dueDate);
      const diff = differenceInDays(target, today);

      if (diff < 0) return { label: '期限切れ', text: 'text-red-600', bg: 'bg-red-50 border-red-200', icon: AlertCircle };
      if (diff === 0) return { label: '今日が期限です', text: 'text-orange-600', bg: 'bg-orange-50 border-orange-200', icon: Zap };
      if (diff === 1) return { label: '明日が期限です', text: 'text-amber-600', bg: 'bg-amber-50 border-amber-200', icon: Clock };
      return null;
  }, [draft.dueDate, draft.completed]);

  if (!isDetailOpen) return null;

  const isNew = selectedTaskId === 'new';
  const hasTitle = !!draft.title?.trim();
  const parentTask = draft.parentId ? tasks.find(t => t.id === draft.parentId) : null;
  const inboxTasks = tasks.filter(t => !t.dueDate && !t.completed);

  // Save Function
  const handleSave = () => {
      if (!draft.title?.trim()) return;

      if (isNew) {
          const newId = uuidv4();
          // 1. Add Parent
          addTask({ ...draft, id: newId });
          // 2. Add Subtasks
          localSubtasks.forEach(st => {
              addTask({ title: st.title, parentId: newId, completed: st.completed, dueDate: st.dueDate, category: draft.category });
          });
      } else {
          // 1. Update Parent
          if(selectedTaskId) updateTask(selectedTaskId, draft);
          // 2. Add New Subtasks (Only newly added in this session effectively, existing ones are managed by direct calls usually, but local state helps UI)
      }
      closeTaskDetail();
  };

  const handleToggleCompletion = () => {
      if (isNew) {
          setDraft(prev => ({ ...prev, completed: !prev.completed }));
      } else if (selectedTaskId) {
          toggleTaskCompletion(selectedTaskId);
          // Sync draft state to match
          setDraft(prev => ({ ...prev, completed: !prev.completed }));
      }
  };

  const handleAddSubtask = (e?: React.FormEvent) => {
      if(e) e.preventDefault();
      if(!manualSubtask.trim()) return;

      if (isNew) {
          setLocalSubtasks([...localSubtasks, { id: uuidv4(), title: manualSubtask, completed: false, dueDate: null }]);
      } else if (selectedTaskId) {
          addTask({ title: manualSubtask, parentId: selectedTaskId, category: draft.category, dueDate: null });
      }
      setManualSubtask('');
  };

  // Subtask Handlers
  const handleSubtaskToggle = (id: string) => {
      if (isNew) {
          setLocalSubtasks(prev => prev.map(p => p.id === id ? {...p, completed: !p.completed} : p));
      } else {
          updateTask(id, { completed: !localSubtasks.find(t => t.id === id)?.completed });
      }
  };

  const handleSubtaskDelete = (id: string) => {
      if (isNew) {
          setLocalSubtasks(prev => prev.filter(st => st.id !== id));
      } else {
          deleteTask(id);
      }
  };

  const checkAI = () => {
      if(!settings.googleApiKey) {
          alert("この機能を利用するには、設定画面でGoogle Gemini APIキーを設定してください。");
          return false;
      }
      return true;
  };

  const handleAISubtasks = async () => {
    if(isGenerating || !draft.title) return;
    if(!checkAI()) return;

    setIsGenerating(true);
    setSuggestionType('SUBTASK');
    try {
        const suggestions = await suggestSubtasks(draft.title, draft.description || '');
        if (suggestions.length > 0) {
            setAiSuggestions(suggestions);
            setShowReviewModal(true);
        } else {
            alert("提案を取得できませんでした");
        }
    } catch {
        alert("AI機能のエラーが発生しました。");
    } finally {
        setIsGenerating(false);
    }
  };

  const handleAITitleSuggestions = async () => {
      if(!checkAI()) return;
      setIsGenerating(true);
      setSuggestionType('TITLE');
      try {
          const suggestions = await suggestTaskIdeas();
          setAiSuggestions(suggestions);
          setShowReviewModal(true);
      } catch {
          alert("提案を取得できませんでした");
      } finally {
          setIsGenerating(false);
      }
  };

  const handleConfirmSuggestions = (selected: string[]) => {
      if (suggestionType === 'SUBTASK') {
        const newItems = selected.map(s => ({ id: uuidv4(), title: s, completed: false, dueDate: null }));
        if (isNew) {
            setLocalSubtasks([...localSubtasks, ...newItems]);
        } else if (selectedTaskId) {
            selected.forEach(s => addTask({ title: s, parentId: selectedTaskId, category: draft.category, dueDate: null }));
        }
      } else {
          // Title suggestion
          if (selected.length > 0) {
              setDraft({ ...draft, title: selected[0] });
          }
      }
      setShowReviewModal(false);
  };

  const handleAutoCategory = async () => {
      if (!draft.title || isAnalyzingCat) return;
      if(!checkAI()) return;

      setIsAnalyzingCat(true);
      const existingCats = settings.categories.map(c => c.name);
      const suggested = await analyzeCategory(draft.title, existingCats);
      setDraft(prev => ({ ...prev, category: suggested }));
      setIsAnalyzingCat(false);
  };

  // Handle assigning an inbox task to the current context (usually date)
  const handleAssignInboxTask = (task: Task) => {
      // We update the existing task with the due date from the draft (which came from Calendar click)
      // And we close the panel immediately as "Done".
      updateTask(task.id, { dueDate: draft.dueDate });
      showNotification(`${task.title} を ${draft.dueDate ? format(draft.dueDate, 'M月d日') : '日付未定'} に割り当てました`);
      closeTaskDetail();
  };

  // Determine subtasks to show
  const displaySubtasks = isNew ? localSubtasks : tasks.filter(t => t.parentId === selectedTaskId);
  
  // Calculate category color
  const getCatColor = (catName: string) => {
      const def = settings.categories.find(c => c.name === catName);
      if (def) {
          // Note: Full mapping isn't strictly needed if we assume standard tailwind colors exist, 
          // but good for explicit fallback.
          return `bg-${def.color}-600 border-${def.color}-600 text-white`;
      }
      return 'bg-white text-slate-500 border-slate-200 hover:border-slate-300';
  };

  const visibleClass = isDetailOpen ? 'translate-y-0 md:translate-x-0' : 'translate-y-full md:translate-y-0 md:translate-x-full';
  
  return (
    <>
        <div className={`fixed inset-0 z-[50] flex items-end md:items-stretch md:justify-end pointer-events-none`}>
            {/* Backdrop */}
            <div 
                className={`absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity duration-300 pointer-events-auto ${isDetailOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} 
                onClick={closeTaskDetail} 
            />
        
            {/* Panel */}
            <div className={`
                relative w-full md:w-[500px] bg-slate-50 h-[92vh] md:h-full 
                rounded-t-2xl md:rounded-l-2xl md:rounded-tr-none shadow-2xl flex flex-col overflow-hidden 
                pointer-events-auto transition-transform duration-300 ease-out ${visibleClass}
            `}>
                
                {/* 1. Header Actions */}
                <div className="px-4 py-3 bg-white border-b border-slate-100 flex items-center justify-between shrink-0 z-10">
                    <div className="flex items-center gap-2">
                        {parentTask && (
                             <button onClick={() => openTaskDetail(parentTask.id)} className="flex items-center text-xs text-slate-500 hover:bg-slate-100 px-2 py-1 rounded-lg">
                                <ArrowLeft size={14} className="mr-1"/> 親: {parentTask.title.slice(0, 8)}...
                             </button>
                        )}
                        {!parentTask && (
                            <button onClick={closeTaskDetail} className="p-2 -ml-2 hover:bg-slate-100 rounded-full text-slate-500">
                                <X size={24} />
                            </button>
                        )}
                    </div>
                    
                    <div className="font-bold text-slate-700">
                        {isNew ? "新しいタスク" : "タスク編集"}
                    </div>
                    
                    <div className="flex items-center gap-2">
                        <button 
                            onClick={handleToggleCompletion}
                            className={`p-2 rounded-full transition-colors ${draft.completed ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'}`}
                            title={draft.completed ? "未完了に戻す" : "完了にする"}
                        >
                            <Check size={20} />
                        </button>
                        <button 
                            onClick={handleSave} 
                            disabled={!hasTitle}
                            className={`font-bold text-sm px-4 py-2 rounded-full transition-colors flex items-center gap-1 ${hasTitle ? 'bg-brand-500 text-white hover:bg-brand-600 shadow-md shadow-brand-200' : 'bg-slate-200 text-slate-400'}`}
                        >
                            <Save size={16} /> 保存
                        </button>
                    </div>
                </div>

                {/* 2. Main Scrollable Content */}
                <div className="flex-1 overflow-y-auto p-4 space-y-6">
                    
                    {/* Title Input */}
                    <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 relative">
                        <div className="flex items-start gap-2">
                            <textarea 
                                value={draft.title || ''}
                                onChange={e => setDraft({...draft, title: e.target.value})}
                                placeholder="何をする必要がありますか？"
                                className={`w-full text-xl md:text-2xl font-bold bg-transparent border-none placeholder:text-slate-300 focus:ring-0 p-0 resize-none leading-tight ${draft.completed ? 'line-through text-slate-400' : ''}`}
                                rows={2}
                                autoFocus={isNew}
                            />
                            {isNew && (
                                <button onClick={handleAITitleSuggestions} className="p-2 bg-violet-50 text-violet-600 rounded-lg hover:bg-violet-100 transition-colors" title="AI提案">
                                    <Wand2 size={18}/>
                                </button>
                            )}
                        </div>
                        {/* Inbox Picker Button (Only visible in Create Mode when title is empty) */}
                        {isNew && !draft.title && inboxTasks.length > 0 && (
                            <div className="mt-4 pt-4 border-t border-slate-100">
                                <button 
                                    onClick={() => setShowInboxPicker(true)}
                                    className="text-sm font-medium text-slate-500 hover:text-brand-600 flex items-center gap-2 w-full p-2 hover:bg-slate-50 rounded-lg transition-colors"
                                >
                                    <Inbox size={16} />
                                    <span>または Inboxから選択 ({inboxTasks.length})</span>
                                    <ArrowDownCircle size={16} className="ml-auto opacity-50"/>
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Metadata Cards (Category & Date) */}
                    <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 space-y-4">
                        {/* Categories */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">カテゴリー</span>
                                <button 
                                    onClick={handleAutoCategory}
                                    disabled={!draft.title || isAnalyzingCat}
                                    className="text-xs flex items-center gap-1 text-violet-600 hover:bg-violet-50 px-2 py-1 rounded transition-colors"
                                >
                                    {isAnalyzingCat ? <Loader2 size={12} className="animate-spin"/> : <Wand2 size={12}/>}
                                    AI自動設定
                                </button>
                            </div>
                            <div className="flex gap-2 overflow-x-auto scrollbar-hide py-1">
                                {settings.categories.map(cat => (
                                    <button
                                        key={cat.id}
                                        onClick={() => setDraft({...draft, category: cat.name})}
                                        className={`px-3 py-1.5 rounded-lg text-sm font-bold border transition-colors whitespace-nowrap ${
                                            draft.category === cat.name ? getCatColor(cat.name) : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'
                                        }`}
                                    >
                                        {cat.name}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Due Date & Created Date */}
                        <div className="pt-3 border-t border-slate-50 space-y-3">
                             <div>
                                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">期限</div>
                                <div className="flex items-center gap-2">
                                    <div className="relative flex-1">
                                        <CalIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                        <input 
                                            type="date"
                                            value={draft.dueDate ? format(draft.dueDate, 'yyyy-MM-dd') : ''}
                                            onChange={e => setDraft({...draft, dueDate: e.target.value ? new Date(e.target.value) : null})}
                                            className="w-full pl-9 bg-slate-50 border-none rounded-lg text-sm font-medium text-slate-700 focus:ring-2 focus:ring-brand-500 py-2"
                                        />
                                    </div>
                                    <button 
                                        onClick={() => setDraft({...draft, dueDate: null})}
                                        className="text-xs text-slate-400 hover:text-slate-600 px-2"
                                    >
                                        クリア
                                    </button>
                                </div>
                                {/* Urgency Alert in Details */}
                                {urgency && (
                                    <div className={`mt-2 flex items-center gap-2 p-2 rounded-lg text-xs font-bold ${urgency.bg} ${urgency.text}`}>
                                        <urgency.icon size={14} />
                                        {urgency.label}
                                    </div>
                                )}
                             </div>
                             
                             {/* Creation Date Display */}
                             {!isNew && draft.createdAt && (
                                <div className="flex items-center gap-2 text-xs text-slate-400">
                                    <Clock size={12}/>
                                    <span>作成日: {format(draft.createdAt, 'yyyy年MM月dd日 HH:mm', { locale: ja })}</span>
                                </div>
                             )}
                        </div>
                    </div>

                    {/* Focus Mode Trigger */}
                    {!isNew && !draft.completed && (
                        <button 
                            onClick={() => setShowFocusMode(true)}
                            className="w-full bg-gradient-to-r from-indigo-500 to-violet-500 text-white p-4 rounded-2xl shadow-lg shadow-indigo-200 hover:shadow-xl transition-all flex items-center justify-between group"
                        >
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-white/20 rounded-full"><Zap fill="white" size={20}/></div>
                                <div className="text-left">
                                    <div className="font-bold text-lg">集中モードを開始</div>
                                    <div className="text-xs text-indigo-100 opacity-90">タイマーを使って実行する</div>
                                </div>
                            </div>
                            <ChevronRight className="opacity-60 group-hover:translate-x-1 transition-transform" />
                        </button>
                    )}

                    {/* Subtasks Section */}
                    <div className="bg-white p-1 rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                        <div className="p-4 border-b border-slate-50 bg-slate-50/50 flex justify-between items-center">
                            <h3 className="font-bold text-slate-700 text-sm">ステップ・細分化</h3>
                            <button 
                                onClick={handleAISubtasks}
                                disabled={isGenerating || !draft.title}
                                className="flex items-center gap-1.5 text-xs font-bold text-violet-600 bg-violet-50 px-3 py-1.5 rounded-lg hover:bg-violet-100 disabled:opacity-50 transition-colors"
                            >
                                {isGenerating ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                                AI分解・提案
                            </button>
                        </div>
                        
                        <div className="p-2 space-y-1">
                            {displaySubtasks.map(st => (
                                <SwipeableSubtaskRow 
                                    key={st.id} 
                                    item={st} 
                                    onToggle={handleSubtaskToggle}
                                    onDelete={handleSubtaskDelete}
                                    onDetail={openTaskDetail}
                                    isNewMode={isNew}
                                />
                            ))}
                        </div>

                        <form onSubmit={handleAddSubtask} className="p-3 bg-slate-50 flex gap-2">
                            <div className="flex-1 flex items-center bg-white border border-slate-200 rounded-xl px-3 py-2 focus-within:ring-2 focus-within:ring-brand-500 focus-within:border-transparent transition-all">
                                <Plus size={20} className="text-slate-400 mr-2" />
                                <input 
                                    value={manualSubtask}
                                    onChange={e => setManualSubtask(e.target.value)}
                                    placeholder="新しいステップを追加..."
                                    className="flex-1 bg-transparent border-none text-sm font-medium focus:ring-0 p-0 placeholder:text-slate-400 text-slate-700"
                                />
                            </div>
                        </form>
                    </div>

                    {/* Description Area */}
                     <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                        <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">メモ</div>
                        <textarea 
                            value={draft.description || ''}
                            onChange={e => setDraft({...draft, description: e.target.value})}
                            placeholder="詳細なメモやリンクなど..."
                            className="w-full text-sm text-slate-700 bg-transparent border-none focus:ring-0 p-0 min-h-[60px]"
                        />
                    </div>

                    {!isNew && (
                        <div className="pt-6 pb-12 text-center">
                            <button 
                                onClick={() => { if(confirm('削除しますか？')) { deleteTask(selectedTaskId!); closeTaskDetail(); } }}
                                className="text-red-500 text-sm font-bold hover:bg-red-50 px-4 py-2 rounded-lg transition-colors flex items-center justify-center gap-2 mx-auto"
                            >
                                <Trash2 size={16}/> このタスクを削除
                            </button>
                        </div>
                    )}
                </div>

                {/* Focus Mode Overlay */}
                {showFocusMode && (
                    <FocusModeOverlay 
                        task={draft} 
                        onClose={() => setShowFocusMode(false)}
                        onComplete={() => {
                            if(selectedTaskId) updateTask(selectedTaskId, { completed: true });
                            setShowFocusMode(false);
                            closeTaskDetail();
                        }}
                        onUpdateDuration={(s) => {
                            if(selectedTaskId) updateTask(selectedTaskId, { timeSpent: (draft.timeSpent || 0) + s });
                        }}
                    />
                )}

                {/* AI Review Modal (Generic for Subtasks and Titles) */}
                {showReviewModal && (
                    <SuggestionModal 
                        title={suggestionType === 'TITLE' ? "AIタスク案" : "AI提案の確認"}
                        suggestions={aiSuggestions}
                        onClose={() => setShowReviewModal(false)}
                        onConfirm={handleConfirmSuggestions}
                        onRegenerate={suggestionType === 'TITLE' ? handleAITitleSuggestions : handleAISubtasks}
                        isLoading={isGenerating}
                        multiSelect={suggestionType === 'SUBTASK'}
                    />
                )}

                 {/* Inbox Picker Overlay */}
                 {showInboxPicker && (
                    <div className="absolute inset-0 z-50 bg-white flex flex-col animate-in slide-in-from-bottom duration-300">
                        <div className="p-4 border-b flex items-center justify-between bg-slate-50 shrink-0">
                            <div className="flex items-center gap-2">
                                <Inbox size={18} className="text-slate-500"/>
                                <h3 className="font-bold text-slate-700">Inboxから選択・割り当て</h3>
                            </div>
                            <button onClick={() => setShowInboxPicker(false)} className="bg-slate-200 p-1 rounded-full text-slate-500 hover:bg-slate-300"><X size={20}/></button>
                        </div>
                        <div className="p-2 bg-brand-50 text-brand-700 text-xs font-bold text-center border-b border-brand-100">
                             割り当て先: {draft.dueDate ? format(draft.dueDate, 'M月d日 (E)', {locale: ja}) : '日付未定'}
                        </div>
                        <div className="flex-1 overflow-y-auto p-4 space-y-2 pb-safe">
                                {inboxTasks.map(t => (
                                    <button 
                                        key={t.id} 
                                        onClick={() => handleAssignInboxTask(t)} 
                                        className="w-full p-3 border border-slate-200 rounded-xl flex items-center justify-between bg-white hover:bg-brand-50 hover:border-brand-200 transition-all group text-left"
                                    >
                                        <div className="flex-1 min-w-0 pr-3">
                                            <span className="font-medium text-slate-700 block truncate">{t.title}</span>
                                            <span className="text-[10px] text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">{t.category}</span>
                                        </div>
                                        <div className="text-brand-500 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <ArrowDownCircle size={24} />
                                        </div>
                                    </button>
                                ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    </>
  );
};