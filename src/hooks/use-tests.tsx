'use client';
import { useMemo } from 'react';
import type { Test } from '@/app/lib/types';
import { useFirestore, useCollection, useMemoFirebase, errorEmitter, FirestorePermissionError } from '@/firebase';
import { collection, doc, setDoc } from 'firebase/firestore';

export function useTests() {
  const firestore = useFirestore();

  const testsCollection = useMemoFirebase(() => {
    if (!firestore) return null;
    return collection(firestore, 'tests');
  }, [firestore]);

  const { data: tests, isLoading, error } = useCollection<Test>(testsCollection);

  const addOrUpdateTests = (newOrUpdatedTests: Test[]) => {
    if (!firestore) {
      console.error("Firestore not available");
      return;
    }
    
    newOrUpdatedTests.forEach(test => {
      // Use the test's own `id` field for the document ID in Firestore.
      const testRef = doc(firestore, 'tests', test.id);
      
      // `setDoc` with `merge: true` will create the document if it doesn't exist,
      // or update it if it does.
      setDoc(testRef, test, { merge: true }).catch(e => {
        const contextualError = new FirestorePermissionError({
            path: testRef.path,
            operation: 'write', // 'create' or 'update'
            requestResourceData: test
        });
        // Emit the contextual error to be caught by the global error listener.
        errorEmitter.emit('permission-error', contextualError);
      });
    });
  };

  return {
    tests: tests || [],
    isLoading,
    error,
    addOrUpdateTests,
  };
}
