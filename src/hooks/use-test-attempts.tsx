'use client';
import {
  useEffect,
  useMemo,
  useCallback,
} from 'react';
import type { TestSummaryData } from '@/app/lib/types';
import { useUser, useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { addDoc, collection, doc, deleteDoc } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';


// Custom hook for components to get attempt data for a specific student (or the logged-in user)
export const useTestAttempts = (studentId?: string, enabled = true) => {
    const { user: authUser, isUserLoading } = useUser();
    const firestore = useFirestore();
    const targetUserId = studentId || authUser?.uid;

    const attemptsCollection = useMemoFirebase(() => {
      if (!firestore || !targetUserId || !enabled) return null;
      return collection(firestore, 'users', targetUserId, 'attempts');
    }, [firestore, targetUserId, enabled]);
  
    const { data: firestoreAttempts, isLoading: isFirestoreLoading, error } = useCollection<TestSummaryData>(attemptsCollection);

    useEffect(() => {
      if (error) {
        console.error("Error fetching test attempts:", error);
      }
    }, [error]);

    const attempts = useMemo(() => firestoreAttempts || [], [firestoreAttempts]);

    return {
        attempts,
        isLoading: (isUserLoading || isFirestoreLoading) && enabled
    }
};

export const useAddMultipleAttempts = () => {
    const { user: authUser } = useUser();
    const firestore = useFirestore();

    return useCallback((newAttemptsData: Omit<TestSummaryData, 'id' | 'completedAt' | 'studentId'>[]) => {
        if (!authUser || !firestore) return;
  
        newAttemptsData.forEach((data, i) => {
          const attemptWithMetadata = {
              ...data,
              id: `attempt_${Date.now() + i}_${Math.random()}`,
              completedAt: new Date().toISOString(),
              studentId: authUser.uid,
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
      }, [firestore, authUser]);
};

export const useDeleteAttempt = () => {
    const firestore = useFirestore();

    return useCallback((studentId: string, attemptId: string) => {
        if (!studentId || !firestore) return;
        const attemptRef = doc(firestore, 'users', studentId, 'attempts', attemptId);
        
        deleteDoc(attemptRef).catch(serverError => {
            const permissionError = new FirestorePermissionError({
                path: attemptRef.path,
                operation: 'delete',
            });
            errorEmitter.emit('permission-error', permissionError);
        });
    
      }, [firestore]);
};

// Convenience hook for adding a single attempt
export const useAddAttempt = () => {
    const addMultipleAttempts = useAddMultipleAttempts();
    return useCallback((newAttemptData: Omit<TestSummaryData, 'id' | 'completedAt' | 'studentId'>) => {
        addMultipleAttempts([newAttemptData]);
    }, [addMultipleAttempts]);
};
