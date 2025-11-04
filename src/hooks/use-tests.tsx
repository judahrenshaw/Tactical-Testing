'use client';
import { useMemo, useCallback } from 'react';
import { useFirestore, useMemoFirebase } from '@/firebase';
import { useCollection } from '@/firebase/firestore/use-collection';
import { useAuth } from '@/contexts/auth-context';
import { collection, doc, writeBatch, deleteDoc } from 'firebase/firestore';
import type { Test, User, TestSection } from '@/app/lib/types';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';


export function useTests() {
    const firestore = useFirestore();
    const { user: authUser, isAuthLoading } = useAuth();

    const testsCollectionRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return collection(firestore, 'tests');
    }, [firestore]);

    const { data, isLoading: isTestsLoading, error } = useCollection<Test>(testsCollectionRef);

    const tests = useMemo(() => data || [], [data]);

    const addOrUpdateTests = useCallback((testsToProcess: (Omit<Test, 'id'> & { id?: string })[], user: User) => {
        if (!firestore || !user) {
          console.error("Firestore service or user is not available.");
          return;
        }
        
        const batch = writeBatch(firestore);
    
        testsToProcess.forEach((parsedTest) => {
          const testId = parsedTest.id || `test_${parsedTest.bookId}_${parsedTest.testNumber}`;
          const testRef = doc(firestore, 'tests', testId);
    
          const finalTestData: Test = {
            ...parsedTest,
            id: testId,
            importedBy: user.id,
            importedAt: new Date().toISOString(),
          } as Test;
    
          batch.set(testRef, finalTestData, { merge: true });
        });
    
        batch.commit().catch(e => {
            const contextualError = new FirestorePermissionError({
                path: 'batch operation on /tests',
                operation: 'write',
                requestResourceData: { testBookIds: testsToProcess.map(t => t.bookId) }
            });
            errorEmitter.emit('permission-error', contextualError);
        });
      }, [firestore]);
    
    const deleteTest = useCallback(async (testId: string) => {
    if (!firestore) {
        console.error("Firestore not available");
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
    }, [firestore]);

    return {
        tests,
        isLoading: isAuthLoading || isTestsLoading,
        error,
        addOrUpdateTests,
        deleteTest
    };
}
