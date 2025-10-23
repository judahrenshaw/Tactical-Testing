'use client';
import { createContext, useContext, useMemo, ReactNode, useCallback } from 'react';
import type { Test, User } from '@/app/lib/types';
import { useFirestore, useCollection, useMemoFirebase, useAuth as useFirebaseAuth } from '@/firebase';
import { collection, doc, writeBatch, deleteDoc } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';


interface TestsContextType {
    tests: Test[];
    isLoading: boolean;
    error: Error | null;
    addOrUpdateTests: (testsToProcess: (Omit<Test, 'id'> & { id?: string })[], user: User) => void;
    deleteTest: (testId: string) => void;
}

const TestsContext = createContext<TestsContextType | null>(null);

export function TestsProvider({ children }: { children: ReactNode }) {
    const firestore = useFirestore();
    const { user: authUser, isAuthLoading } = useFirebaseAuth();
    
    // Only admins should fetch all tests globally.
    // Other roles will fetch them on the pages where they are needed.
    const shouldFetchAll = authUser?.role === 'Admin' || authUser?.role === 'Super Admin';

    const testsCollectionRef = useMemoFirebase(() => {
      if (!firestore || !shouldFetchAll) return null;
      return collection(firestore, 'tests');
    }, [firestore, shouldFetchAll]);
  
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

    const contextValue = useMemo(() => ({
        tests,
        isLoading: isAuthLoading || isTestsLoading,
        error,
        addOrUpdateTests,
        deleteTest
    }), [tests, isAuthLoading, isTestsLoading, error, addOrUpdateTests, deleteTest]);
  
    return (
        <TestsContext.Provider value={contextValue}>
            {children}
        </TestsContext.Provider>
    );
}

export function useTestsContext() {
    const context = useContext(TestsContext);
    if (!context) {
        throw new Error('useTestsContext must be used within a TestsProvider');
    }
    return context;
}
