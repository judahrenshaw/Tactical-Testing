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
import { addDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { collection, doc } from 'firebase/firestore';

interface TestAttemptsContextType {
  useStudentAttempts: (studentId?: string) => { attempts: TestSummaryData[], isLoading: boolean };
  addAttempt: (newAttempt: Omit<TestSummaryData, 'id' | 'completedAt'>) => void;
  addMultipleAttempts: (newAttemptsData: Omit<TestSummaryData, 'id' | 'completedAt'>[]) => void;
  deleteAttempt: (attemptId: string) => void;
}

const TestAttemptsContext = createContext<TestAttemptsContextType | null>(null);

const LOCAL_STORAGE_KEY_PREFIX = 'testAttempts_';

export function TestAttemptsProvider({ children }: { children: ReactNode }) {
  const { user: authUser, isUserLoading } = useUser();
  const firestore = useFirestore();

  const getLocalStorageKey = (userId?: string | null) => 
    userId ? `${LOCAL_STORAGE_KEY_PREFIX}${userId}` : null;
  
  const useStudentAttempts = (studentId?: string) => {
    const targetUserId = studentId || authUser?.uid;
    const isOwnAttempts = !studentId || studentId === authUser?.uid;

    const [localAttempts, setLocalAttempts] = useState<TestSummaryData[]>([]);
    const [isInitialLoad, setIsInitialLoad] = useState(true);

    // Load from localStorage on mount or when user changes
    useEffect(() => {
      setIsInitialLoad(true);
      if (!isUserLoading && targetUserId) {
        const key = getLocalStorageKey(targetUserId);
        if (key) {
          try {
            const storedAttempts = localStorage.getItem(key);
            if (storedAttempts) {
              setLocalAttempts(JSON.parse(storedAttempts));
            } else {
              setLocalAttempts([]);
            }
          } catch (error) {
            console.error('Failed to load test attempts from local storage:', error);
            setLocalAttempts([]);
          }
        }
      } else if (!isUserLoading) {
        setLocalAttempts([]);
      }
      setIsInitialLoad(false);
    }, [targetUserId, isUserLoading]);
    
    const attemptsCollection = useMemoFirebase(() => {
      if (!firestore || !targetUserId) return null;
      return collection(firestore, 'users', targetUserId, 'attempts');
    }, [firestore, targetUserId]);
  
    const { data: firestoreAttempts, isLoading: isFirestoreLoading } = useCollection<TestSummaryData>(attemptsCollection);

    // Effect to sync Firestore data to local state and localStorage
    useEffect(() => {
        if (firestoreAttempts && isOwnAttempts) {
            // Firestore is the source of truth. Update local state and storage.
            setLocalAttempts(firestoreAttempts);
            const key = getLocalStorageKey(targetUserId);
            if (key) {
                try {
                    localStorage.setItem(key, JSON.stringify(firestoreAttempts));
                } catch (error) {
                    console.error('Failed to save test attempts to local storage:', error);
                }
            }
        } else if (firestoreAttempts && !isOwnAttempts) {
            // For viewing others, just display firestore data, don't save to local storage
            setLocalAttempts(firestoreAttempts);
        }
    }, [firestoreAttempts, isOwnAttempts, targetUserId]);

    return {
        attempts: localAttempts,
        isLoading: isUserLoading || isFirestoreLoading || isInitialLoad
    }
  };
  
  const addAttempt = useCallback(
    (newAttemptData: Omit<TestSummaryData, 'id' | 'completedAt'>) => {
      addMultipleAttempts([newAttemptData]);
    },
    []
  );

  const addMultipleAttempts = useCallback(
    (newAttemptsData: Omit<TestSummaryData, 'id' | 'completedAt'>[]) => {
      if (!authUser || !firestore) return;

      const key = getLocalStorageKey(authUser.uid);
      if (!key) return;

      const newAttempts: TestSummaryData[] = newAttemptsData.map((data, i) => ({
        ...data,
        id: `attempt_${Date.now() + i}_${Math.random()}`,
        completedAt: new Date().toISOString(),
      }));

      // 1. Optimistic UI update
      setLocalAttempts(prev => {
        const updated = [...prev, ...newAttempts];
        // 2. Persist to localStorage
        try {
          localStorage.setItem(key, JSON.stringify(updated));
        } catch (error) {
          console.error('Failed to save multiple test attempts to local storage:', error);
        }
        return updated;
      });
      
      // 3. Save to Firestore
      const attemptsCollection = collection(firestore, 'users', authUser.uid, 'attempts');
      newAttempts.forEach(attempt => {
        addDocumentNonBlocking(attemptsCollection, attempt);
      });
    },
    [authUser, firestore]
  );

  const deleteAttempt = useCallback((attemptId: string) => {
    if (!authUser || !firestore) return;

    const key = getLocalStorageKey(authUser.uid);
    if (!key) return;

    // 1. Optimistic UI update
    setLocalAttempts(prev => {
        const updated = prev.filter(a => a.id !== attemptId);
        // 2. Persist to localStorage
        try {
            localStorage.setItem(key, JSON.stringify(updated));
        } catch (error) {
            console.error('Failed to save deleted test attempt to local storage:', error);
        }
        return updated;
    });

    // 3. Delete from Firestore
    const attemptRef = doc(firestore, 'users', authUser.uid, 'attempts', attemptId);
    deleteDocumentNonBlocking(attemptRef);

  }, [authUser, firestore]);

  const contextValue = useMemo(() => ({
    useStudentAttempts,
    addAttempt,
    addMultipleAttempts,
    deleteAttempt,
  }), [addAttempt, addMultipleAttempts, deleteAttempt]);

  return (
    <TestAttemptsContext.Provider value={contextValue}>
      {children}
    </TestAttemptsContext.Provider>
  );
}

// This hook is now for fetching any student's attempts
export const useTestAttempts = (studentId?: string) => {
    const context = useContext(TestAttemptsContext);
    if (!context) {
        throw new Error(
        'useTestAttempts must be used within a TestAttemptsProvider'
        );
    }
    return context.useStudentAttempts(studentId);
};

export const useTestAttemptsMutations = () => {
    const context = useContext(TestAttemptsContext);
    if (!context) {
        throw new Error(
        'useTestAttemptsMutations must be used within a TestAttemptsProvider'
        );
    }
    return { 
        addAttempt: context.addAttempt,
        addMultipleAttempts: context.addMultipleAttempts,
        deleteAttempt: context.deleteAttempt,
    };
}
