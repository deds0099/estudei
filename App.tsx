
import React, { useState, useEffect, useMemo } from 'react';
import { Layout } from './components/Layout';
import { generateSchedule, suggestAdjustment } from './services/geminiService';
import { StudyBlock, StudyType, StudentProfile } from './types';
import { usePersistence } from './hooks/usePersistence';
import { CheckCircle, AlertTriangle, PlayCircle, Loader2, Sparkles, RefreshCcw, TrendingUp, Zap, Clock, Download, FileText, CalendarDays } from 'lucide-react';
import { ProgressChart } from './components/ProgressChart';
import { FocusTimer } from './components/FocusTimer';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState('input');
  const [rawInput, setRawInput] = useState('');
  const [blocks, setBlocks] = useState<StudyBlock[]>([]);
  const [loading, setLoading] = useState(false);
  const [completedBlocks, setCompletedBlocks] = useState<Set<string>>(new Set());
  const [profile, setProfile] = useState<StudentProfile>({
    dailyBlocks: 3,
    blockDuration: 50,
    studyDays: [1, 2, 3, 4, 5], // Mon-Fri default
    pomodoro: {
      studyTime: 25,
      breakTime: 5,
      sessionsBeforeLongBreak: 4,
      longBreakTime: 15
    }
  });
  const [focusingBlock, setFocusingBlock] = useState<StudyBlock | null>(null);

  const { loadingAuth } = usePersistence(
    blocks,
    completedBlocks,
    profile,
    rawInput,
    setBlocks,
    setCompletedBlocks,
    setProfile,
    setRawInput
  );

  if (loadingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <Loader2 className="w-12 h-12 text-indigo-600 animate-spin mb-4" />
        <h2 className="text-xl font-bold text-slate-700">Sincronizando seus estudos...</h2>
      </div>
    );
  }

  const handleGenerate = async () => {
    if (!rawInput.trim()) {
      alert("Por favor, cole sua lista de matérias primeiro!");
      return;
    }
    if (profile.studyDays.length === 0) {
      alert("Selecione pelo menos um dia da semana para estudar!");
      return;
    }

    setLoading(true);
    try {
      const newBlocks = await generateSchedule(rawInput, profile);
      if (!newBlocks || newBlocks.length === 0) {
        throw new Error("O modelo não retornou blocos válidos.");
      }

      const blocksWithId = newBlocks.map((b: any, i: number) => ({
        ...b,
        id: `block-${b.weekIndex}-${b.dayIndex}-${b.blockIndex}-${Math.random().toString(36).substr(2, 9)}`
      }));

      setBlocks(blocksWithId);
      setActiveTab('schedule');
    } catch (error) {
      console.error(error);
      alert("Erro ao gerar o cronograma. Isso pode acontecer se o edital for muito grande ou complexo. Tente colar uma parte menor ou verificar sua internet.");
    } finally {
      setLoading(false);
    }
  };

  const toggleBlock = (id: string) => {
    setCompletedBlocks(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handlePrint = () => {
    if (blocks.length === 0) {
      alert("Gere um cronograma primeiro!");
      return;
    }
    const originalTitle = document.title;
    document.title = `Meu_Cronograma_Estudos_${new Date().toLocaleDateString('pt-BR').replace(/\//g, '-')}`;
    window.print();
    document.title = originalTitle;
  };

  const toggleDay = (day: number) => {
    setProfile(prev => ({
      ...prev,
      studyDays: prev.studyDays.includes(day)
        ? prev.studyDays.filter(d => d !== day)
        : [...prev.studyDays, day].sort()
    }));
  };

  const getStats = () => {
    const subjects = Array.from(new Set(blocks.map(b => b.subject)));
    return subjects.map(s => {
      const subjectBlocks = blocks.filter(b => b.subject === s);
      const completed = subjectBlocks.filter(b => completedBlocks.has(b.id)).length;
      return { subject: s, total: subjectBlocks.length, completed };
    });
  };

  const days = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const dayInitials = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

  const weeks = useMemo(() => {
    const grouped: { [key: number]: StudyBlock[] } = {};
    blocks.forEach(b => {
      if (!grouped[b.weekIndex]) grouped[b.weekIndex] = [];
      grouped[b.weekIndex].push(b);
    });
    return Object.keys(grouped).sort((a, b) => parseInt(a) - parseInt(b)).map(w => ({
      index: parseInt(w),
      blocks: grouped[parseInt(w)]
    }));
  }, [blocks]);

  return (
    <Layout activeTab={activeTab} setActiveTab={setActiveTab}>

      <div className="print-header">
        <h1>estudeihoje</h1>
        <p>Cronograma Completo • Gerado em {new Date().toLocaleDateString('pt-BR')}</p>
        <p className="mt-1 font-bold">{weeks.length} semanas de preparação</p>
      </div>

      {focusingBlock && (
        <FocusTimer
          block={focusingBlock}
          config={{ studyTime: profile.pomodoro.studyTime, breakTime: profile.pomodoro.breakTime }}
          onClose={() => setFocusingBlock(null)}
          onComplete={() => {
            toggleBlock(focusingBlock.id);
            setFocusingBlock(null);
          }}
        />
      )}

      {activeTab === 'input' && (
        <div className="space-y-6">
          <header className="mb-8">
            <h2 className="text-3xl font-bold text-slate-900">Configurar Cronograma</h2>
            <p className="text-slate-500 mt-2">Personalize seus dias de estudo e importe seu edital.</p>
          </header>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
            <div className="mb-8">
              <label className="block text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-indigo-500" /> Dias Disponíveis para Estudo
              </label>
              <div className="flex flex-wrap gap-2">
                {days.map((day, idx) => (
                  <button
                    key={idx}
                    onClick={() => toggleDay(idx)}
                    className={`flex-1 min-w-[60px] py-3 rounded-xl border text-sm font-bold transition-all ${profile.studyDays.includes(idx)
                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-100'
                      : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                      }`}
                  >
                    <span className="md:hidden">{dayInitials[idx]}</span>
                    <span className="hidden md:inline">{day}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Blocos por Dia</label>
                <input
                  type="number"
                  value={profile.dailyBlocks}
                  onChange={e => setProfile({ ...profile, dailyBlocks: parseInt(e.target.value) || 1 })}
                  className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Duração Padrão (minutos)</label>
                <input
                  type="number"
                  value={profile.blockDuration}
                  onChange={e => setProfile({ ...profile, blockDuration: parseInt(e.target.value) || 1 })}
                  className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white"
                />
              </div>
            </div>

            <label className="block text-sm font-semibold text-slate-700 mb-2">Lista de Matérias e Tópicos</label>
            <textarea
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder="Ex: Português: Crase, Pontuação. Matemática: Regra de 3..."
              className="w-full h-48 p-4 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all resize-none font-mono text-sm bg-slate-50"
            />

            <button
              onClick={handleGenerate}
              disabled={loading}
              className="w-full mt-8 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 px-8 rounded-xl flex items-center justify-center gap-3 transition-all disabled:opacity-50 shadow-lg shadow-indigo-100"
            >
              {loading ? (
                <>
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span>Organizando seu edital...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-6 h-6" />
                  <span>{blocks.length > 0 ? 'Regerar Cronograma' : 'Gerar Cronograma'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {activeTab === 'schedule' && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 no-print">
            <div>
              <h2 className="text-3xl font-bold text-slate-900">Meu Cronograma</h2>
              <p className="text-slate-500 mt-1">Plano de {weeks.length} semanas pronto para execução.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrint}
                className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white hover:bg-indigo-700 rounded-xl font-bold transition-all shadow-lg shadow-indigo-200 active:scale-95"
              >
                <Download className="w-5 h-5" /> Salvar como PDF
              </button>
            </div>
          </div>

          {blocks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
              <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center text-slate-400">
                <CalendarDays className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-700">Nada gerado ainda</h3>
              <button onClick={() => setActiveTab('input')} className="text-indigo-600 font-bold underline">Importar matérias</button>
            </div>
          ) : (
            <div className="space-y-16 pb-24">
              {weeks.map((week) => (
                <div key={week.index} className="week-section">
                  <div className="flex items-center gap-4 mb-8">
                    <h3 className="text-2xl font-black text-indigo-900">SEMANA {week.index + 1}</h3>
                    <div className="flex-1 h-px bg-indigo-100"></div>
                  </div>

                  <div className="space-y-12">
                    {days.map((dayName, dayIdx) => {
                      const dayBlocks = week.blocks.filter(b => b.dayIndex === dayIdx).sort((a, b) => a.blockIndex - b.blockIndex);
                      if (dayBlocks.length === 0) return null;

                      return (
                        <div key={`${week.index}-${dayIdx}`} className="day-section">
                          <h4 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-5">
                            {dayName}
                          </h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {dayBlocks.map((block) => {
                              const isDone = completedBlocks.has(block.id);
                              return (
                                <div
                                  key={block.id}
                                  className={`p-5 rounded-2xl border transition-all ${isDone
                                    ? 'bg-emerald-50 border-emerald-200 opacity-80'
                                    : 'bg-white border-slate-100 hover:border-indigo-300 shadow-sm'
                                    }`}
                                >
                                  <div className="flex justify-between items-start mb-3">
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${block.type === 'Teoria' ? 'bg-blue-100 text-blue-700' :
                                      block.type === 'Questões' ? 'bg-purple-100 text-purple-700' :
                                        'bg-amber-100 text-amber-700'
                                      }`}>
                                      {block.type}
                                    </span>
                                    <div className="flex items-center gap-2 no-print">
                                      {!isDone && (
                                        <button onClick={() => setFocusingBlock(block)} className="p-1 text-slate-400 hover:text-indigo-600">
                                          <Zap className="w-5 h-5" />
                                        </button>
                                      )}
                                      <button onClick={() => toggleBlock(block.id)}>
                                        {isDone ? <CheckCircle className="text-emerald-500 w-5 h-5" /> : <PlayCircle className="text-slate-300 w-5 h-5" />}
                                      </button>
                                    </div>
                                  </div>
                                  <h4 className={`font-bold leading-tight ${isDone ? 'text-emerald-900 line-through italic' : 'text-slate-800'}`}>
                                    {block.subject}
                                  </h4>
                                  <p className={`text-sm mt-1 ${isDone ? 'text-emerald-700' : 'text-slate-500'}`}>
                                    {block.topic}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'dashboard' && (
        <div className="space-y-8 animate-in fade-in duration-500">
          <header>
            <h2 className="text-3xl font-bold text-slate-900">Meu Painel</h2>
            <p className="text-slate-500 mt-1">Seu progresso é salvo automaticamente neste navegador.</p>
          </header>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Tópicos Totais</p>
              <h3 className="text-5xl font-black text-indigo-600 mt-3">{blocks.length}</h3>
            </div>
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Concluídos</p>
              <h3 className="text-5xl font-black text-emerald-500 mt-3">{completedBlocks.size}</h3>
            </div>
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Evolução</p>
              <h3 className="text-5xl font-black text-slate-900 mt-3">
                {blocks.length > 0 ? Math.round((completedBlocks.size / blocks.length) * 100) : 0}%
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pb-12">
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100">
              <h4 className="font-bold text-slate-800 mb-8 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-indigo-500" /> Desempenho por Matéria
              </h4>
              <ProgressChart data={getStats()} />
            </div>

            <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100">
              <h4 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
                <FileText className="w-5 h-5 text-emerald-500" /> Próximos passos
              </h4>
              <ul className="space-y-3">
                {blocks.filter(b => !completedBlocks.has(b.id)).slice(0, 8).map((b, i) => (
                  <li key={i} className="flex flex-col p-4 bg-slate-50 rounded-xl">
                    <span className="text-[10px] font-black text-indigo-600 uppercase mb-1">{b.subject}</span>
                    <span className="text-sm text-slate-700 font-medium leading-snug">{b.topic}</span>
                  </li>
                ))}
                {blocks.length > 0 && blocks.filter(b => !completedBlocks.has(b.id)).length === 0 && (
                  <div className="py-12 text-center text-emerald-600 font-bold">Edital 100% concluído! 🏆</div>
                )}
              </ul>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="max-w-2xl mx-auto space-y-8 animate-in fade-in duration-500">
          <header>
            <h2 className="text-3xl font-bold text-slate-900">Ajustes</h2>
            <p className="text-slate-500 mt-1">As alterações são gravadas na memória local.</p>
          </header>

          <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100 space-y-8">
            <div className="space-y-6">
              <h4 className="font-bold text-slate-800 flex items-center gap-2">
                <Zap className="w-5 h-5 text-amber-500" /> Modo Pomodoro
              </h4>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 rounded-xl">
                  <span className="text-[10px] font-black text-slate-400 block mb-1 uppercase tracking-wider">Foco (Min)</span>
                  <input
                    type="number"
                    value={profile.pomodoro.studyTime}
                    onChange={e => setProfile({ ...profile, pomodoro: { ...profile.pomodoro, studyTime: parseInt(e.target.value) || 1 } })}
                    className="bg-transparent text-2xl font-black w-full text-indigo-600"
                  />
                </div>
                <div className="p-4 bg-slate-50 rounded-xl">
                  <span className="text-[10px] font-black text-slate-400 block mb-1 uppercase tracking-wider">Pausa (Min)</span>
                  <input
                    type="number"
                    value={profile.pomodoro.breakTime}
                    onChange={e => setProfile({ ...profile, pomodoro: { ...profile.pomodoro, breakTime: parseInt(e.target.value) || 1 } })}
                    className="bg-transparent text-2xl font-black w-full text-emerald-600"
                  />
                </div>
              </div>
            </div>

            <hr className="border-slate-100" />

            <div className="p-6 bg-red-50 rounded-2xl border border-red-100">
              <h5 className="font-bold text-red-800 mb-2 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" /> Zona de Perigo
              </h5>
              <p className="text-sm text-red-700 mb-6">Essa ação limpará seus dados locais e online para este usuário.</p>
              <button
                onClick={() => {
                  if (confirm("Resetar tudo? Essa ação não pode ser desfeita.")) {
                    localStorage.clear();
                    setBlocks([]);
                    setCompletedBlocks(new Set());
                    setRawInput('');
                    // Firebase will sync these empty states automatically given the hook logic
                    window.location.reload();
                  }
                }}
                className="w-full py-4 rounded-xl bg-white border border-red-200 text-red-600 font-black text-xs uppercase tracking-widest hover:bg-red-600 hover:text-white transition-all"
              >
                Limpar Memória Completa
              </button>
            </div>
          </div>
        </div>
      )}

    </Layout>
  );
};

export default App;
