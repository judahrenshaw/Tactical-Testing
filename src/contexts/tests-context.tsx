'use client';
import { createContext, useContext, useMemo, ReactNode } from 'react';
import type { Test } from '@/app/lib/types';
import { useFirestore, useCollection, useMemoFirebase, useAuth } from '@/firebase';
import { collection, doc, writeBatch, deleteDoc } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

interface TestsContextType {
    tests: Test[];
    isLoading: boolean;
    error: Error | null;
    addOrUpdateTests: (testsToProcess: Omit<Test, 'id'>[]) => void;
    deleteTest: (testId: string) => void;
}

const TestsContext = createContext<TestsContextType | null>(null);

export function TestsProvider({ children }: { children: ReactNode }) {
    const firestore = useFirestore();
    const { user } = useAuth();
    
    const isMockUser = user?.id === 'mock-user';
  
    const testsCollectionRef = useMemoFirebase(() => {
      if (!firestore || !user || isMockUser) return null;
      // Admins and Super Admins should be able to see all tests.
      // This query is now simpler and more correct.
      return collection(firestore, 'tests');
    }, [firestore, user, isMockUser]);
  
    const { data, isLoading, error } = useCollection<Test>(testsCollectionRef);

    const tests = useMemo(() => data || [], [data]);
  
    const addOrUpdateTests = (testsToProcess: Omit<Test, 'id'>[]) => {
      if (!firestore || !user || isMockUser) {
        console.error("Firestore not available, user not authenticated, or using mock user");
        return;
      }
      
      const batch = writeBatch(firestore);
  
      testsToProcess.forEach((test) => {
        // Ensure the ID is consistently generated
        const testId = `test_${test.bookId}_${test.testNumber}`;
        const testWithIdAndMetadata: Test = {
          ...test,
          id: testId,
          importedBy: user.id, // CRITICAL: Add the user ID of the importer
        };
        const testRef = doc(firestore, 'tests', testId);
        // Use the complete object with all required fields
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

    const contextValue = useMemo(() => ({
        tests,
        isLoading: user && !isMockUser ? isLoading : false,
        error,
        addOrUpdateTests,
        deleteTest
    }), [tests, isLoading, error, user, isMockUser]);
  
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
