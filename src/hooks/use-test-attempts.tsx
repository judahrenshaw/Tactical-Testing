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
import { collection, query, where } from 'firebase/firestore';

interface TestAttemptsContextType {
  attempts: TestSummaryData[];
  addAttempt: (newAttempt: Omit<TestSummaryData, 'id' | 'completedAt'>) => void;
  isLoading: boolean;
}

const TestAttemptsContext = createContext<TestAttemptsContextType | null>(null);

const LOCAL_STORAGE_KEY_PREFIX = 'testAttempts_';

export function TestAttemptsProvider({ children }: { children: ReactNode }) {
  const { user: authUser, isUserLoading } = useUser();
  const firestore = useFirestore();

  const getLocalStorageKey = (userId?: string | null) => 
    userId ? `${LOCAL_STORAGE_KEY_PREFIX}${userId}` : null;

  // In-memory state, source of truth for the UI
  const [localAttempts, setLocalAttempts] = useState<TestSummaryData[]>([]);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  // Load from localStorage on mount or when user changes
  useEffect(() => {
    setIsInitialLoad(true);
    if (!isUserLoading) {
      const key = getLocalStorageKey(authUser?.uid);
      if (key) {
        try {
          const storedAttempts = localStorage.getItem(key);
          if (storedAttempts) {
            setLocalAttempts(JSON.parse(storedAttempts));
          } else {
            setLocalAttempts([]); // Clear for new user
          }
        } catch (error) {
          console.error('Failed to load test attempts from local storage:', error);
          setLocalAttempts([]);
        }
      } else {
        setLocalAttempts([]); // No user, no attempts
      }
      setIsInitialLoad(false);
    }
  }, [authUser, isUserLoading]);
  
  // This function provides a hook for a specific student's attempts
  const useStudentAttempts = (studentId?: string) => {
    const targetUserId = studentId || authUser?.uid;

    const attemptsCollection = useMemoFirebase(() => {
      if (!firestore || !targetUserId) return null;
      return collection(firestore, 'users', targetUserId, 'attempts');
    }, [firestore, targetUserId]);
  
    const { data: firestoreAttempts, isLoading: isFirestoreLoading } = useCollection<TestSummaryData>(attemptsCollection);

    // Effect to sync Firestore data to local state when it arrives
    useEffect(() => {
        if (firestoreAttempts) {
            // This is for viewing another student's data; we don't merge with local state
            if (studentId && authUser?.uid !== studentId) {
                setLocalAttempts(firestoreAttempts);
            } else if (!studentId) { // This is for the authenticated user
                // A more sophisticated merge could be done here, for now, Firestore is truth
                setLocalAttempts(firestoreAttempts);
                const key = getLocalStorageKey(authUser?.uid);
                if (key) {
                    try {
                        localStorage.setItem(key, JSON.stringify(firestoreAttempts));
                    } catch (error) {
                        console.error('Failed to save test attempts to local storage:', error);
                    }
                }
            }
        }
    }, [firestoreAttempts, studentId, authUser]);

    return {
        attempts: localAttempts,
        isLoading: isUserLoading || isFirestoreLoading || isInitialLoad
    }
  };
  
  const addAttempt = useCallback(
    (newAttemptData: Omit<TestSummaryData, 'id' | 'completedAt'>) => {
        if (!authUser) return; // Can't add attempts if not logged in

        const newAttempt: TestSummaryData = {
            ...newAttemptData,
            id: `attempt_${Date.now()}_${Math.random()}`,
            completedAt: new Date().toISOString(),
        };

        const key = getLocalStorageKey(authUser.uid);
        if (!key) return;

        // 1. Update in-memory state immediately for UI responsiveness
        setLocalAttempts(prev => [...prev, newAttempt]);
      
        // 2. Persist to localStorage for offline cache
        // We read from state *after* updating to ensure we have the latest.
        setLocalAttempts(currentAttempts => {
            try {
                localStorage.setItem(key, JSON.stringify(currentAttempts));
            } catch (error) {
                console.error('Failed to save test attempt to local storage:', error);
            }
            return currentAttempts;
        });

        // 3. Save to Firestore
        const attemptsCollection = collection(firestore, 'users', authUser.uid, 'attempts');
        addDocumentNonBlocking(attemptsCollection, newAttempt);
    },
    [authUser, firestore]
  );

  const contextValue = useMemo(() => ({
    useStudentAttempts,
    addAttempt,
  }), [addAttempt]);

  // A bit of a hacky way to provide a multi-faceted context
  return (
    <TestAttemptsContext.Provider value={contextValue as any}>
      {children}
    </TestAttemptsContext.Provider>
  );
}

// This hook is now for the LOGGED-IN user's attempts
export const useTestAttempts = (studentId?: string) => {
    const context = useContext(TestAttemptsContext);
    if (!context) {
        throw new Error(
        'useTestAttempts must be used within a TestAttemptsProvider'
        );
    }
    // This is a bit of a type-casting dance because the context value is dynamic
    const { useStudentAttempts } = context as unknown as { useStudentAttempts: (studentId?: string) => { attempts: TestSummaryData[], isLoading: boolean }};
    return useStudentAttempts(studentId);
};

export const useTestAttemptsMutations = () => {
    const context = useContext(TestAttemptsContext);
    if (!context) {
        throw new Error(
        'useTestAttemptsMutations must be used within a TestAttemptsProvider'
        );
    }
    return { addAttempt: context.addAttempt };
}
