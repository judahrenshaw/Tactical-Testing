'use client';
import { useState, useCallback, createContext, useContext, ReactNode } from 'react';
import type { TestSummaryData } from '@/app/lib/types';
import { mockTestAttempts } from '@/app/lib/mock-data';

interface TestAttemptsContextType {
  attempts: TestSummaryData[];
  addAttempt: (newAttempt: TestSummaryData) => void;
  isLoading: boolean;
}

const TestAttemptsContext = createContext<TestAttemptsContextType | null>(null);

export function TestAttemptsProvider({ children }: { children: ReactNode }) {
  const [attempts, setAttempts] = useState<TestSummaryData[]>(mockTestAttempts);
  const [isLoading, setIsLoading] = useState(false);

  const addAttempt = useCallback((newAttempt: TestSummaryData) => {
    setAttempts((prevAttempts) => [...prevAttempts, newAttempt]);
  }, []);

  return (
    <TestAttemptsContext.Provider value={{ attempts, addAttempt, isLoading }}>
      {children}
    </TestAttemptsContext.Provider>
  );
}

export const useTestAttempts = () => {
  const context = useContext(TestAttemptsContext);
  if (!context) {
    throw new Error('useTestAttempts must be used within a TestAttemptsProvider');
  }
  return context;
};
