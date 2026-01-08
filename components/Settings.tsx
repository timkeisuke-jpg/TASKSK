import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { Save, User as UserIcon, LogOut, Database, RotateCcw, Trash2, Tag, ChevronDown, ChevronUp, X, CheckCircle2, RefreshCcw } from 'lucide-react';
import { CategoryDef } from '../types';
import { v4 as uuidv4 } from 'uuid';

// --- Components ---
const Section: React.FC<{ 
    title: string; 
    icon: React.ElementType; 
    children: React.ReactNode; 
    isOpen: boolean; 
    onToggle: () => void;
    id?: string;
}> = ({ title, icon: Icon, children, isOpen, onToggle, id }) => (
    <div id={id} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden mb-4 transition-all scroll-mt-20">
        <button 
            onClick={onToggle}
            className={`w-full flex items-center justify-between p-4 text-left font-bold transition-colors ${isOpen ? 'bg-slate-50 text-slate-800' : 'text-slate-600 hover:bg-slate-50'}`}
        >
            <span className="flex items-center gap-2"><Icon size={18} className={isOpen ? 'text-brand-500' : 'text-slate-400'}/> {title}</span>
            {isOpen ? <ChevronUp size={18} className="text-slate-400"/> : <ChevronDown size={18} className="text-slate-400"/>}
        </button>
        {isOpen && (
            <div className="p-5 border-t border-gray-100 animate-in slide-in-from-top-2 duration-200">
                {children}
            </div>
        )}
    </div>
);

const CategoryModal: React.FC<{
    categories: CategoryDef[];
    onClose: () => void;
    onSave: (cats: CategoryDef[]) => void;
}> = ({ categories, onClose, onSave }) => {
    const [localCats, setLocalCats] = useState<CategoryDef[]>(categories);
    const [newName, setNewName] = useState('');
    const [newColor, setNewColor] = useState('slate');

    const colors = [
        'slate', 'red', 'orange', 'amber', 'yellow', 'lime', 
        'green', 'emerald', 'teal', 'cyan', 'sky', 'blue', 
        'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose'
    ];

    const handleAdd = () => {
        if (!newName.trim()) return;
        setLocalCats([...localCats, { id: uuidv4(), name: newName, color: newColor }]);
        setNewName('');
    };

    const handleRemove = (id: string) => {
        setLocalCats(localCats.filter(c => c.id !== id));
    };

    const handleSave = () => {
        onSave(localCats);
        onClose();
    };

    return (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl flex flex-col max-h-[80vh] animate-in zoom-in-95 duration-200">
                <div className="p-4 border-b flex items-center justify-between bg-slate-50 rounded-t-2xl">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2"><Tag size={18}/> カテゴリ編集</h3>
                    <button onClick={onClose} className="p-1 hover:bg-slate-200 rounded-full"><X size={20}/></button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    <div className="flex flex-wrap gap-2">
                        {localCats.map(cat => (
                            <div key={cat.id} className="flex items-center bg-slate-50 border border-slate-200 rounded-lg pl-2 pr-1 py-1">
                                <div className={`w-3 h-3 rounded-full bg-${cat.color}-500 mr-2 shrink-0`}/>
                                <span className="text-sm font-medium text-slate-700 mr-2 truncate max-w-[100px]">{cat.name}</span>
                                <button onClick={() => handleRemove(cat.id)} className="text-slate-400 hover:text-red-500 p-1"><X size={14}/></button>
                            </div>
                        ))}
                    </div>

                    <div className="pt-4 border-t border-slate-100">
                        <label className="text-xs font-bold text-slate-400 uppercase mb-2 block">新規追加</label>
                        <div className="flex gap-2 mb-3">
                            <input 
                                value={newName}
                                onChange={e => setNewName(e.target.value)}
                                placeholder="カテゴリ名..."
                                className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                            />
                            <button onClick={handleAdd} className="bg-slate-800 text-white px-4 rounded-lg hover:bg-slate-700 font-bold text-sm">追加</button>
                        </div>
                        <div className="grid grid-cols-6 gap-2">
                            {colors.map(color => (
                                <button
                                    key={color}
                                    onClick={() => setNewColor(color)}
                                    className={`w-full aspect-square rounded-full bg-${color}-500 transition-transform ${newColor === color ? 'ring-2 ring-offset-2 ring-slate-400 scale-110' : 'hover:opacity-80'}`}
                                    title={color}
                                />
                            ))}
                        </div>
                    </div>
                </div>

                <div className="p-4 border-t bg-slate-50 rounded-b-2xl">
                    <button onClick={handleSave} className="w-full bg-brand-600 text-white py-3 rounded-xl font-bold hover:bg-brand-700 shadow-lg shadow-brand-200">
                        変更を保存
                    </button>
                </div>
            </div>
        </div>
    );
};

export const SettingsView: React.FC = () => {
    const { settings, updateSettings, user, logout, resetData, deleteDemoData, restoreDemoData } = useStore();
    const [name, setName] = useState(settings.userName);
    
    // Accordion State
    const [openSection, setOpenSection] = useState<string | null>('profile');
    
    // Category Modal
    const [showCatModal, setShowCatModal] = useState(false);

    const toggleSection = (sec: string) => setOpenSection(openSection === sec ? null : sec);

    const handleSave = () => {
        updateSettings({ userName: name });
        alert("設定を保存しました。");
    };

    return (
        <div className="p-6 pb-24 max-w-2xl mx-auto w-full h-full overflow-y-auto">
            <h1 className="text-2xl font-bold text-slate-800 mb-6">設定</h1>
            
            {/* Status Dashboard */}
            <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl p-5 text-white shadow-lg mb-6 flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
                <div>
                    <h2 className="font-bold text-lg mb-1">システムステータス</h2>
                    <p className="text-slate-400 text-xs">AI機能はバックエンドで最適化されています</p>
                </div>
                <div className="flex gap-3">
                    <div className="px-3 py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 flex items-center gap-2">
                        <CheckCircle2 size={16}/>
                        <div className="flex flex-col text-left">
                            <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">AIエンジン</span>
                            <span className="text-xs font-bold">有効</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="mb-8">
                <button 
                    onClick={deleteDemoData}
                    className="w-full bg-white border border-orange-200 text-orange-600 px-4 py-3 rounded-xl shadow-sm hover:bg-orange-50 font-bold flex items-center justify-center gap-2 transition-all"
                >
                    <Trash2 size={18}/> デモデータを削除する
                </button>
            </div>

            <div className="space-y-2">
                <Section id="section-profile" title="ユーザー情報" icon={UserIcon} isOpen={openSection === 'profile'} onToggle={() => toggleSection('profile')}>
                    <div className="mb-4">
                        <label className="block text-xs font-medium text-gray-500 mb-1">表示名</label>
                        <input 
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full border border-gray-200 rounded-lg p-2 text-sm"
                        />
                    </div>
                </Section>

                <Section id="section-category" title="カテゴリ管理" icon={Tag} isOpen={openSection === 'category'} onToggle={() => toggleSection('category')}>
                    <div className="flex flex-wrap gap-2 mb-4">
                        {settings.categories.map(cat => (
                            <span key={cat.id} className="flex items-center bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs font-medium text-slate-600">
                                <div className={`w-2 h-2 rounded-full bg-${cat.color}-500 mr-2`}/>
                                {cat.name}
                            </span>
                        ))}
                    </div>
                    <button 
                        onClick={() => setShowCatModal(true)}
                        className="w-full py-2 border-2 border-dashed border-slate-200 rounded-xl text-slate-500 font-bold text-sm hover:bg-slate-50 hover:border-slate-300 transition-all flex items-center justify-center gap-2"
                    >
                        <Tag size={16}/> カテゴリを編集・追加
                    </button>
                </Section>

                <Section id="section-data" title="詳細データ管理" icon={Database} isOpen={openSection === 'data'} onToggle={() => toggleSection('data')}>
                     <div className="space-y-4">
                        <div className="pt-2">
                             <button onClick={resetData} className="w-full py-3 border border-red-200 text-red-500 rounded-xl text-sm font-bold hover:bg-red-50 flex items-center justify-center gap-2 transition-colors">
                                <RotateCcw size={16}/> 全データリセット
                            </button>
                        </div>
                        {user && (
                            <div className="pt-4">
                                <button onClick={logout} className="w-full py-3 bg-slate-100 text-slate-600 rounded-xl text-sm font-bold hover:bg-slate-200 flex items-center justify-center gap-2">
                                    <LogOut size={16}/> ログアウト
                                </button>
                            </div>
                        )}
                        <div className="pt-4 text-center">
                            <button onClick={restoreDemoData} className="text-xs text-slate-400 hover:text-brand-500 flex items-center justify-center gap-1 mx-auto">
                                <RefreshCcw size={12}/> デモデータを復活させる
                            </button>
                        </div>
                    </div>
                </Section>

                <div className="pt-4 sticky bottom-4">
                    <button onClick={handleSave} className="w-full bg-slate-800 text-white py-3 rounded-xl font-bold shadow-lg hover:bg-slate-700 flex items-center justify-center gap-2 transform active:scale-95 transition-all">
                        <Save size={18} /> 保存する
                    </button>
                </div>
            </div>

            {showCatModal && (
                <CategoryModal 
                    categories={settings.categories} 
                    onClose={() => setShowCatModal(false)}
                    onSave={(cats) => {
                        updateSettings({ categories: cats });
                        setShowCatModal(false);
                    }}
                />
            )}
        </div>
    );
};