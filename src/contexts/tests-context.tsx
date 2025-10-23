'use client';
import { createContext, useContext, useMemo, ReactNode } from 'react';
import type { Test, User } from '@/app/lib/types';
import { useFirestore, useCollection, useMemoFirebase, useAuth } from '@/firebase';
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
    const { isAuthLoading } = useAuth();
    
    const testsCollectionRef = useMemoFirebase(() => {
      if (!firestore) return null;
      return collection(firestore, 'tests');
    }, [firestore]);
  
    const { data, isLoading: isTestsLoading, error } = useCollection<Test>(testsCollectionRef);

    const tests = useMemo(() => data || [], [data]);
  
    const addOrUpdateTests = (testsToProcess: (Omit<Test, 'id'> & { id?: string })[], user: User) => {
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
        // If the test object already has an ID, use it. Otherwise, generate one.
        const testId = test.id || `test_${test.bookId}_${test.testNumber}`;
        const testWithIdAndMetadata: Test = {
          ...test,
          id: testId,
          importedBy: user.id,
          importedAt: new Date().toISOString(),
        };
        const testRef = doc(firestore, 'tests', testId);
        // Use merge: true to update existing tests or create new ones.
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
    };
  
    const deleteTest = async (testId: string) => {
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
    }

    const contextValue = useMemo(() => ({
        tests,
        isLoading: isAuthLoading || isTestsLoading,
        error,
        addOrUpdateTests,
        deleteTest
    }), [tests, isAuthLoading, isTestsLoading, error]);
  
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
