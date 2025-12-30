
import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, X, Coffee, Brain, Bell } from 'lucide-react';
import { StudyBlock } from '../types';

interface FocusTimerProps {
  block: StudyBlock;
  onClose: () => void;
  onComplete: () => void;
  config: { studyTime: number; breakTime: number };
}

export const FocusTimer: React.FC<FocusTimerProps> = ({ block, onClose, onComplete, config }) => {
  const [isActive, setIsActive] = useState(false);
  const [isBreak, setIsBreak] = useState(false);
  const [timeLeft, setTimeLeft] = useState(config.studyTime * 60);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    // Basic beep sound using data URI
    const beep = "data:audio/wav;base64,UklGRl9vT19XQVZFRm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YTtvT18=";
    audioRef.current = new Audio('https://actions.google.com/sounds/v1/alarms/beep_short.ogg');
  }, []);

  useEffect(() => {
    let interval: number | undefined;

    if (isActive && timeLeft > 0) {
      interval = window.setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0) {
      handlePhaseEnd();
    }

    return () => clearInterval(interval);
  }, [isActive, timeLeft]);

  const handlePhaseEnd = () => {
    audioRef.current?.play().catch(() => {});
    setIsActive(false);
    
    if (!isBreak) {
      // Finished study, switch to break
      setIsBreak(true);
      setTimeLeft(config.breakTime * 60);
      if (confirm("Sessão concluída! Hora de uma pausa de " + config.breakTime + " minutos?")) {
        setIsActive(true);
      }
    } else {
      // Finished break, switch back to study
      setIsBreak(false);
      setTimeLeft(config.studyTime * 60);
      alert("Pausa terminada! Pronto para voltar?");
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const progress = isBreak 
    ? (timeLeft / (config.breakTime * 60)) * 100 
    : (timeLeft / (config.studyTime * 60)) * 100;

  return (
    <div className="fixed inset-0 z-[100] bg-slate-900 flex flex-col items-center justify-center p-6 transition-all">
      <button 
        onClick={onClose}
        className="absolute top-6 right-6 text-slate-400 hover:text-white transition-colors"
      >
        <X className="w-8 h-8" />
      </button>

      <div className="max-w-md w-full text-center space-y-8">
        <div className="space-y-2">
          <span className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-bold uppercase tracking-widest ${
            isBreak ? 'bg-emerald-500/10 text-emerald-400' : 'bg-indigo-500/10 text-indigo-400'
          }`}>
            {isBreak ? <Coffee className="w-4 h-4" /> : <Brain className="w-4 h-4" />}
            {isBreak ? 'Em Pausa' : 'Foco Total'}
          </span>
          <h2 className="text-2xl font-bold text-white mt-4">{block.subject}</h2>
          <p className="text-slate-400">{block.topic}</p>
        </div>

        {/* Timer Circle */}
        <div className="relative w-72 h-72 mx-auto flex items-center justify-center">
          <svg className="absolute inset-0 w-full h-full -rotate-90">
            <circle
              cx="144"
              cy="144"
              r="130"
              stroke="currentColor"
              strokeWidth="8"
              fill="transparent"
              className="text-slate-800"
            />
            <circle
              cx="144"
              cy="144"
              r="130"
              stroke="currentColor"
              strokeWidth="8"
              fill="transparent"
              strokeDasharray={816}
              strokeDashoffset={816 - (816 * progress) / 100}
              className={`${isBreak ? 'text-emerald-500' : 'text-indigo-500'} transition-all duration-1000 ease-linear`}
              strokeLinecap="round"
            />
          </svg>
          <div className="text-7xl font-mono font-black text-white tracking-tighter">
            {formatTime(timeLeft)}
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-6">
          <button 
            onClick={() => {
              setIsActive(false);
              setTimeLeft(isBreak ? config.breakTime * 60 : config.studyTime * 60);
            }}
            className="p-4 rounded-full bg-slate-800 text-slate-300 hover:text-white transition-all"
          >
            <RotateCcw className="w-6 h-6" />
          </button>
          
          <button 
            onClick={() => setIsActive(!isActive)}
            className={`p-6 rounded-full shadow-2xl transition-all transform active:scale-95 ${
              isBreak ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-indigo-600 hover:bg-indigo-500'
            } text-white`}
          >
            {isActive ? <Pause className="w-10 h-10 fill-current" /> : <Play className="w-10 h-10 fill-current ml-1" />}
          </button>

          <button 
            onClick={onComplete}
            className="p-4 rounded-full bg-slate-800 text-emerald-400 hover:bg-emerald-900/30 transition-all"
            title="Concluir bloco"
          >
            <CheckCircleIcon className="w-6 h-6" />
          </button>
        </div>

        <p className="text-slate-500 text-xs mt-8">
          Mantenha esta aba aberta. Avisaremos quando o tempo acabar.
        </p>
      </div>
    </div>
  );
};

const CheckCircleIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);
