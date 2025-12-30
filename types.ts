
export enum StudyType {
  THEORY = 'Teoria',
  PRACTICE = 'Questões',
  REVIEW = 'Revisão'
}

export enum Difficulty {
  EASY = 'Fácil',
  MEDIUM = 'Média',
  HARD = 'Difícil'
}

export interface Topic {
  id: string;
  subject: string;
  name: string;
  difficulty: Difficulty;
  completed: boolean;
  lastStudied?: string;
}

export interface StudyBlock {
  id: string;
  subject: string;
  topic: string;
  duration: number; // in minutes
  type: StudyType;
  dayIndex: number; // 0-6
  weekIndex: number; // 0, 1, 2...
  blockIndex: number;
}

export interface PomodoroConfig {
  studyTime: number;
  breakTime: number;
  sessionsBeforeLongBreak: number;
  longBreakTime: number;
}

export interface StudentProfile {
  dailyBlocks: number;
  blockDuration: number;
  prioritySubject?: string;
  pomodoro: PomodoroConfig;
  studyDays: number[]; // [1, 2, 3, 5] e.g. Mon, Tue, Wed, Fri
}

export interface DashboardStats {
  totalTopics: number;
  completedTopics: number;
  subjectBreakdown: { subject: string; total: number; completed: number }[];
}
