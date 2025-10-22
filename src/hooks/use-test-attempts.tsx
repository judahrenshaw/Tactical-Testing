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

  // This internal hook fetches attempts for a given user ID
  const useStudentAttempts = (studentId?: string) => {
    const targetUserId = studentId || authUser?.uid;

    const attemptsCollection = useMemoFirebase(() => {
      if (!firestore || !targetUserId) return null;
      return collection(firestore, 'users', targetUserId, 'attempts');
    }, [firestore, targetUserId]);
  
    const { data: firestoreAttempts, isLoading: isFirestoreLoading, error } = useCollection<TestSummaryData>(attemptsCollection);

    useEffect(() => {
      if (error) {
        console.error("Error fetching test attempts:", error);
      }
    }, [error]);

    const attempts = useMemo(() => firestoreAttempts || [], [firestoreAttempts]);

    return {
        attempts,
        isLoading: isUserLoading || isFirestoreLoading
    }
  };
  
  const addMultipleAttempts = useCallback(
    (newAttemptsData: Omit<TestSummaryData, 'id' | 'completedAt'>[]) => {
      if (!authUser || !firestore) return;

      newAttemptsData.forEach((data, i) => {
        const attemptWithMetadata = {
            ...data,
            id: `attempt_${Date.now() + i}_${Math.random()}`,
            completedAt: new Date().toISOString(),
        }
        const attemptsCollection = collection(firestore, 'users', authUser.uid, 'attempts');
        addDoc(attemptsCollection, attemptWithMetadata).catch(serverError => {
          const permissionError = new FirestorePermissionError({
            path: attemptsCollection.path,
            operation: 'create',
            requestResourceData: attemptWithMetadata,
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

  const contextValue = useMemo(() => ({
    useStudentAttempts,
    addMultipleAttempts,
    deleteAttempt,
  }), [addMultipleAttempts, deleteAttempt]);

  return (
    <TestAttemptsContext.Provider value={contextValue}>
      {children}
    </TestAttemptsContext.Provider>
  );
}

// Custom hook for components to get attempt data for a specific student (or the logged-in user)
export const useTestAttempts = (studentId?: string) => {
    const context = useContext(TestAttemptsContext);
    if (!context) {
        throw new Error(
        'useTestAttempts must be used within a TestAttemptsProvider'
        );
    }
    return context.useStudentAttempts(studentId);
};

// Custom hook for components to get mutation functions (add, delete)
export const useTestAttemptsMutations = () => {
    const context = useContext(TestAttemptsContext);
    if (!context) {
        throw new Error(
        'useTestAttemptsMutations must be used within a TestAttemptsProvider'
        );
    }
    const { addMultipleAttempts, deleteAttempt } = context;

    // Define addAttempt using addMultipleAttempts for convenience
    const addAttempt = (newAttemptData: Omit<TestSummaryData, 'id' | 'completedAt'>) => {
        addMultipleAttempts([newAttemptData]);
    };

    return { 
        addAttempt,
        addMultipleAttempts,
        deleteAttempt,
    };
}
