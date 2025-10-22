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
import { addDoc, collection, doc, deleteDoc } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

interface TestAttemptsContextType {
  useStudentAttempts: (studentId?: string) => { attempts: TestSummaryData[], isLoading: boolean };
  addMultipleAttempts: (newAttemptsData: Omit<TestSummaryData, 'id' | 'completedAt'>[]) => void;
  deleteAttempt: (attemptId: string) => void;
}

const TestAttemptsContext = createContext<TestAttemptsContextType | null>(null);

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
  
  const addMultipleAttempts = useCallback(
    (newAttemptsData: Omit<TestSummaryData, 'id' | 'completedAt'>[]) => {
      if (!authUser || !firestore) return;

      const newAttempts: TestSummaryData[] = newAttemptsData.map((data, i) => ({
        ...data,
        id: `attempt_${Date.now() + i}_${Math.random()}`,
        completedAt: new Date().toISOString(),
      }));

      // Non-blocking writes to firestore for each attempt
      newAttempts.forEach(attempt => {
        const attemptsCollection = collection(firestore, 'users', authUser.uid, 'attempts');
        addDoc(attemptsCollection, attempt).catch(serverError => {
          const permissionError = new FirestorePermissionError({
            path: attemptsCollection.path,
            operation: 'create',
            requestResourceData: attempt,
          });
          errorEmitter.emit('permission-error', permissionError);
        });
      });
    },
    [authUser, firestore]
  );

  const deleteAttempt = useCallback((attemptId: string) => {
    if (!authUser || !firestore) return;
    const attemptRef = doc(firestore, 'users', authUser.uid, 'attempts', attemptId);
    
    deleteDoc(attemptRef).catch(serverError => {
        const permissionError = new FirestorePermissionError({
            path: attemptRef.path,
            operation: 'delete',
        });
        errorEmitter.emit('permission-error', permissionError);
    });

  }, [authUser, firestore]);
  
  const addAttempt = (newAttemptData: Omit<TestSummaryData, 'id' | 'completedAt'>) => {
      addMultipleAttempts([newAttemptData]);
  };

  const contextValue = useMemo(() => ({
    useStudentAttempts,
    addMultipleAttempts,
    deleteAttempt,
  }), [useStudentAttempts, addMultipleAttempts, deleteAttempt]);

  return (
    <TestAttemptsContext.Provider value={contextValue}>
      {children}
    </TestAttemptsContext.Provider>
  );
}

const LOCAL_STORAGE_KEY_PREFIX = 'testAttempts_';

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
    // Manually adding addAttempt back in because of the circular dependency issue
    const addAttempt = (newAttemptData: Omit<TestSummaryData, 'id' | 'completedAt'>) => {
        context.addMultipleAttempts([newAttemptData]);
    };
    return { 
        addAttempt,
        addMultipleAttempts: context.addMultipleAttempts,
        deleteAttempt: context.deleteAttempt,
    };
}
