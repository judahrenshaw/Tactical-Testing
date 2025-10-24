
export type UserRole = 'Super Admin' | 'Admin' | 'Educator' | 'Student';

export interface BaseUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar: string;
  status: 'pre-registered' | 'active';
}

export interface Student extends BaseUser {
  role: 'Student';
  accommodations: {
    timeMultiplier: number;
    optionalScience: boolean;
    optionalWriting: boolean;
  };
}

export interface Educator extends BaseUser {
  role: 'Educator';
  assignedStudentIds: string[];
}

export interface Admin extends BaseUser {
  role: 'Admin' | 'Super Admin';
}

export type User = Student | Educator | Admin;


export interface Invitation {
    name: string;
    email: string;
    role: UserRole;
    accommodations?: {
      timeMultiplier: number;
      optionalScience: boolean;
      optionalWriting: boolean;
    };
    assignedStudentIds?: string[];
}


export interface ScaleMapping {
  raw: number;
  scaled: number;
}

export interface ScaleChart {
  id: string;
  type: 'old' | 'new';
  sectionName: string;
  scale: ScaleMapping[];
}

export interface TestSection {
  id: string; // e.g., 'English', 'Math'
  name: string;
  questionCount: number;
  timeInMinutes: number;
  answerChoices: string[];
  answers: string[]; 
}

export interface Test {
  id: string;
  bookId: string;
  testNumber: number;
  version: string;
  title: string;
  sections: TestSection[];
  importedBy: string;
  importedAt: string;
  scaleChartType: 'old' | 'new';
}

export interface ScoreTrend {
  testId: string;
  at: string;
  scaled: number;
}

export interface SectionProgress {
  section: 'English' | 'Math' | 'Reading' | 'Science' | 'Composite' | 'Writing';
  trend: ScoreTrend[];
}

export interface ScoreProgressData {
  studentId: string;
  sectionsProgress: SectionProgress[];
}

export interface TimePerQuestionData {
  section: string;
  attemptId: string;
  idealSec: number;
  avgSec: number;
}

export interface StudentAnalytics {
    studentId: string;
    timePerQuestion: TimePerQuestionData[];
}

export interface AnswerAttempt {
    questionNumber: number;
    selectedAnswer?: string;
    crossedOutAnswers: string[];
    isDit: boolean; 
    isDash: boolean;
    isFinal: boolean;
    firstAnswer?: string;
}

export interface TestSummaryData {
    id: string;
    completedAt: string;
    test: Test;
    sectionName: string;
    answers: AnswerAttempt[];
    totalTime?: number; // Make optional for practice
    // This will be calculated from the answer key
    rawScore: number;
    scaledScore: number;
    isMockExam?: boolean;
}
