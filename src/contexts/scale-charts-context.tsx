'use client';
import { createContext, useContext, useMemo, ReactNode, useCallback } from 'react';
import type { ScaleChart, Test } from '@/app/lib/types';
import { useFirestore, useCollection, useMemoFirebase, useAuth as useFirebaseAuth } from '@/firebase';
import { collection, doc, writeBatch, deleteDoc } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

interface ScaleChartsContextType {
    scaleCharts: ScaleChart[];
    isLoading: boolean;
    error: Error | null;
    addOrUpdateScaleCharts: (charts: Omit<ScaleChart, 'id'>[]) => void;
    deleteScaleChart: (chartId: string) => void;
    getChartForTest: (test: Test, sectionName: string) => ScaleChart | undefined;
}

const ScaleChartsContext = createContext<ScaleChartsContextType | null>(null);

export function ScaleChartsProvider({ children }: { children: ReactNode }) {
    const firestore = useFirestore();
    const { user: authUser, isAuthLoading } = useFirebaseAuth();
    
    // Only admins should fetch all charts globally.
    // Other roles will fetch them on the pages where they are needed.
    const shouldFetchAll = authUser?.role === 'Admin' || authUser?.role === 'Super Admin';

    const chartsCollectionRef = useMemoFirebase(() => {
      if (!firestore || !shouldFetchAll) return null;
      return collection(firestore, 'scaleCharts');
    }, [firestore, shouldFetchAll]);
  
    const { data, isLoading: isChartsLoading, error } = useCollection<ScaleChart>(chartsCollectionRef);

    const scaleCharts = useMemo(() => data || [], [data]);
  
    const addOrUpdateScaleCharts = useCallback((chartsToProcess: Omit<ScaleChart, 'id'>[]) => {
      if (!firestore) {
        console.error("Firestore service not available.");
        return;
      }
      
      const batch = writeBatch(firestore);
  
      chartsToProcess.forEach((chart) => {
        const chartId = `${chart.type}_${chart.sectionName}`;
        const chartRef = doc(firestore, 'scaleCharts', chartId);
        batch.set(chartRef, chart, { merge: true });
      });
  
      batch.commit().catch(e => {
          const contextualError = new FirestorePermissionError({
              path: 'batch operation on /scaleCharts',
              operation: 'write',
              requestResourceData: { charts: chartsToProcess.map(c => `${c.type}_${c.sectionName}`) }
          });
          errorEmitter.emit('permission-error', contextualError);
      });
    }, [firestore]);
  
    const deleteScaleChart = useCallback(async (chartId: string) => {
      if (!firestore) {
          console.error("Firestore not available");
          return;
      }
      const chartRef = doc(firestore, 'scaleCharts', chartId);
      try {
          await deleteDoc(chartRef);
      } catch(e) {
          const contextualError = new FirestorePermissionError({
              path: chartRef.path,
              operation: 'delete',
          });
          errorEmitter.emit('permission-error', contextualError);
      }
    }, [firestore]);

    const getChartForTest = useCallback((test: Test, sectionName: string): ScaleChart | undefined => {
        if (!test) return undefined;
        // This function will still work because admins will have all charts loaded.
        // For students, we will need to ensure charts are loaded where needed if this doesn't work.
        const chartId = `${test.scaleChartType}_${sectionName}`;
        return scaleCharts.find(c => c.id === chartId);
    }, [scaleCharts]);

    const contextValue = useMemo(() => ({
        scaleCharts,
        isLoading: isAuthLoading || isChartsLoading,
        error,
        addOrUpdateScaleCharts,
        deleteScaleChart,
        getChartForTest,
    }), [scaleCharts, isAuthLoading, isChartsLoading, error, addOrUpdateScaleCharts, deleteScaleChart, getChartForTest]);
  
    return (
        <ScaleChartsContext.Provider value={contextValue}>
            {children}
        </ScaleChartsContext.Provider>
    );
}

export function useScaleChartsContext() {
    const context = useContext(ScaleChartsContext);
    if (!context) {
        throw new Error('useScaleChartsContext must be used within a ScaleChartsProvider');
    }
    return context;
}
