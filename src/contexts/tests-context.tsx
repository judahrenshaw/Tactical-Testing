'use client';
import { createContext, useContext, useMemo, ReactNode } from 'react';
import type { Test, User, ScaleMapping } from '@/app/lib/types';
import { useFirestore, useCollection, useMemoFirebase, useAuth } from '@/firebase';
import { collection, doc, writeBatch, deleteDoc, getDocs, query, where } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

type ScaleChartImportData = {
    testNumber: number;
    sectionName: string;
    scale: ScaleMapping[];
}

interface TestsContextType {
    tests: Test[];
    isLoading: boolean;
    error: Error | null;
    addOrUpdateTests: (testsToProcess: (Omit<Test, 'id'> & { id?: string })[], user: User) => void;
    addOrUpdateScaleCharts: (charts: ScaleChartImportData[]) => void;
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
        const testId = test.id || `test_${test.bookId}_${test.testNumber}`;
        const testWithIdAndMetadata: Test = {
          ...test,
          id: testId,
          importedBy: user.id,
          importedAt: new Date().toISOString(),
        };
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
    };

    const addOrUpdateScaleCharts = async (charts: ScaleChartImportData[]) => {
        if (!firestore) return;

        const batch = writeBatch(firestore);

        for (const chartData of charts) {
            const testsQuery = query(
                collection(firestore, 'tests'),
                where('testNumber', '==', chartData.testNumber)
            );

            try {
                const querySnapshot = await getDocs(testsQuery);
                querySnapshot.forEach(testDoc => {
                    const test = testDoc.data() as Test;
                    const updatedSections = test.sections.map(section => {
                        if (section.name.toLowerCase() === chartData.sectionName.toLowerCase()) {
                            return { ...section, scaleChart: chartData.scale };
                        }
                        return section;
                    });

                    batch.update(testDoc.ref, { sections: updatedSections });
                });
            } catch (e) {
                console.error("Error fetching tests to update scale charts", e);
            }
        }

        batch.commit().catch(e => {
            const contextualError = new FirestorePermissionError({
                path: 'batch operation on /tests (for scale charts)',
                operation: 'update',
                requestResourceData: { charts: charts.map(c => c.testNumber) }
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
        addOrUpdateScaleCharts,
        deleteTest
    }), [tests, isAuthLoading, isTestsLoading, error, addOrUpdateScaleCharts]);
  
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
