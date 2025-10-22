'use client';
import {
  useState,
  useCallback,
  createContext,
  useContext,
  ReactNode,
  useEffect,
  useMemo,
} from 'react';
import type { TestSummaryData } from '@/app/lib/types';
import { useUser, useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { addDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { collection } from 'firebase/firestore';

interface TestAttemptsContextType {
  attempts: TestSummaryData[];
  addAttempt: (newAttempt: Omit<TestSummaryData, 'id' | 'completedAt'>) => void;
  isLoading: boolean;
}

const TestAttemptsContext = createContext<TestAttemptsContextType | null>(null);

const LOCAL_STORAGE_KEY = 'testAttempts';

export function TestAttemptsProvider({ children }: { children: ReactNode }) {
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();

  // In-memory state, source of truth for the UI
  const [localAttempts, setLocalAttempts] = useState<TestSummaryData[]>([]);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  
  // Fetch attempts from Firestore
  const attemptsCollection = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return collection(firestore, 'users', user.uid, 'attempts');
  }, [firestore, user]);

  const { data: firestoreAttempts, isLoading: isFirestoreLoading } = useCollection<TestSummaryData>(attemptsCollection);

  // Effect to load from localStorage on mount (for logged-out users or initial load)
  useEffect(() => {
    try {
      const storedAttempts = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (storedAttempts) {
        setLocalAttempts(JSON.parse(storedAttempts));
      }
    } catch (error) {
      console.error('Failed to load test attempts from local storage:', error);
    }
    setIsInitialLoad(false);
  }, []);

  // Effect to sync Firestore data to local state when it arrives
  useEffect(() => {
    if (firestoreAttempts) {
        // A more sophisticated merge could be done here, but for now we'll just take firestore's data
        setLocalAttempts(firestoreAttempts);
        // Also update localStorage to have the latest data for offline use
        try {
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(firestoreAttempts));
        } catch (error) {
            console.error('Failed to save test attempts to local storage:', error);
        }
    }
  }, [firestoreAttempts]);

  const addAttempt = useCallback(
    (newAttemptData: Omit<TestSummaryData, 'id' | 'completedAt'>) => {
      const newAttempt: TestSummaryData = {
        ...newAttemptData,
        id: `attempt_${Date.now()}`,
        completedAt: new Date().toISOString(),
      };

      // 1. Update in-memory state immediately for UI responsiveness
      const updatedAttempts = [...localAttempts, newAttempt];
      setLocalAttempts(updatedAttempts);
      
      // 2. Persist to localStorage for offline cache
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updatedAttempts));
      } catch (error) {
        console.error('Failed to save test attempt to local storage:', error);
      }

      // 3. If user is logged in, save to Firestore
      if (user && attemptsCollection) {
        // We use the non-blocking version so the UI doesn't wait
        addDocumentNonBlocking(attemptsCollection, newAttempt);
      }
    },
    [localAttempts, user, attemptsCollection]
  );

  const isLoading = isUserLoading || isFirestoreLoading || isInitialLoad;

  return (
    <TestAttemptsContext.Provider value={{ attempts: localAttempts, addAttempt, isLoading }}>
      {children}
    </TestAttemptsContext.Provider>
  );
}

export const useTestAttempts = () => {
  const context = useContext(TestAttemptsContext);
  if (!context) {
    throw new Error(
      'useTestAttempts must be used within a TestAttemptsProvider'
    );
  }
  return context;
};
