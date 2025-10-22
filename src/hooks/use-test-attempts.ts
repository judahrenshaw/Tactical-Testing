'use client';
import { useState, useEffect, useCallback } from 'react';
import type { TestSummaryData } from '@/app/lib/types';

const ATTEMPTS_STORAGE_KEY = 'tactical_testing_attempts';

export function useTestAttempts() {
  const [attempts, setAttempts] = useState<TestSummaryData[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    try {
      const storedAttempts = localStorage.getItem(ATTEMPTS_STORAGE_KEY);
      if (storedAttempts) {
        setAttempts(JSON.parse(storedAttempts));
      }
    } catch (error) {
      console.error('Failed to load test attempts from localStorage:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const addAttempt = useCallback((newAttempt: TestSummaryData) => {
    const newAttempts = [...attempts, newAttempt];
    setAttempts(newAttempts);
    try {
      localStorage.setItem(ATTEMPTS_STORAGE_KEY, JSON.stringify(newAttempts));
    } catch (error) {
        console.error('Failed to save test attempt to localStorage:', error);
    }
  }, [attempts]);

  const clearAttempts = useCallback(() => {
    setAttempts([]);
    try {
        localStorage.removeItem(ATTEMPTS_STORAGE_KEY);
    } catch (error) {
        console.error('Failed to clear test attempts from localStorage:', error);
    }
  }, []);

  return { attempts, addAttempt, clearAttempts, isLoading };
}
