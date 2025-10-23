'use client';
import { useMemo, useCallback } from 'react';
import { useFirestore, useCollection, useMemoFirebase, useAuth } from '@/firebase';
import { collection, doc, writeBatch, deleteDoc } from 'firebase/firestore';
import type { Test, User } from '@/app/lib/types';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';


export function useTests() {
    const firestore = useFirestore();
    const { user: authUser, isAuthLoading } = useAuth();

    const shouldFetchAll = authUser?.role === 'Admin' || authUser?.role === 'Super Admin';

    const testsCollectionRef = useMemoFirebase(() => {
        if (!firestore) return null; // Don't query if firestore is not ready
        // For non-admins, we still fetch. Security rules will enforce read access.
        return collection(firestore, 'tests');
    }, [firestore]);

    const { data, isLoading: isTestsLoading, error } = useCollection<Test>(testsCollectionRef);

    const tests = useMemo(() => data || [], [data]);

    const addOrUpdateTests = useCallback((testsToProcess: (Omit<Test, 'id'> & { id?: string })[], user: User) => {
        if (!firestore) {
          console.error("Firestore service not available.");
          return;
        }
        if (!user) {
          console.error("User object is not available at the time of import.");
          return;
        }
        
        const batch = writeBatch(firestore);
    
        testsToProcess.forEach((test) => {
          const testId = test.id || `test_${test.bookId}_${test.testNumber}`;
          const testWithIdAndMetadata: Test = {
            ...test,
            id: testId,
            importedBy: user.id,
            importedAt: new Date().toISOString(),
          } as Test;
          const testRef = doc(firestore, 'tests', testId);
          batch.set(testRef, testWithIdAndMetadata, { merge: true });
        });
    
        batch.commit().catch(e => {
            const contextualError = new FirestorePermissionError({
                path: 'batch operation on /tests',
                operation: 'write',
                requestResourceData: { tests: testsToProcess.map(t => t.bookId) }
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
