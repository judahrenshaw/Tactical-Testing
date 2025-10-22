'use client';
import { useMemo } from 'react';
import type { Test, TestSection } from '@/app/lib/types';
import { useFirestore, useCollection, useMemoFirebase, errorEmitter, FirestorePermissionError, useAuth } from '@/firebase';
import { collection, doc, writeBatch, deleteDoc } from 'firebase/firestore';

export function useTests() {
  const firestore = useFirestore();
  const { user } = useAuth();
  
  const isMockUser = user?.id === 'mock-user';

  const testsCollectionRef = useMemoFirebase(() => {
    if (!firestore || !user || isMockUser) return null;
    return collection(firestore, 'tests');
  }, [firestore, user, isMockUser]);

  const { data: tests, isLoading, error } = useCollection<Test>(testsCollectionRef);

  const addOrUpdateTests = (testsToProcess: Omit<Test, 'id'>[]) => {
    if (!firestore || isMockUser) {
      console.error("Firestore not available or using mock user");
      return;
    }
    
    const batch = writeBatch(firestore);

    testsToProcess.forEach((test) => {
      const testWithId = {
        ...test,
        id: `test_${test.bookId}_${test.testNumber}`,
      }
      const testRef = doc(firestore, 'tests', testWithId.id);
      batch.set(testRef, testWithId, { merge: true });
    });

    batch.commit().catch(e => {
        const contextualError = new FirestorePermissionError({
            path: 'batch operation on /tests',
            operation: 'write',
            requestResourceData: { tests: testsToProcess.map(t => t.bookId) }
        });
        errorEmitter.emit('permission-error', contextualError);
    });
  };

  const deleteTest = async (testId: string) => {
    if (!firestore || isMockUser) {
        console.error("Firestore not available or using mock user");
        return;
    }
    const testRef = doc(firestore, 'tests', testId);
    try {
        await deleteDoc(testRef);
    } catch(e) {
        const contextualError = new FirestorePermissionError({
            path: testRef.path,
            operation: 'delete',
        });
        errorEmitter.emit('permission-error', contextualError);
    }
  }

  return {
    tests: tests ?? [],
    isLoading: user && !isMockUser ? isLoading : false,
    error,
    addOrUpdateTests,
    deleteTest,
  };
}
