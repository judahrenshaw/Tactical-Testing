
'use client';
import { useMemo, useCallback } from 'react';
import { firestore } from '@/firebase/config';
import { useCollection } from '@/firebase/firestore/use-collection';
import { useMemoFirebase } from '@/firebase/use-memo-firebase';
import { useAuth } from '@/contexts/auth-context';
import { collection, doc, writeBatch, deleteDoc } from 'firebase/firestore';
import type { ScaleChart, Test } from '@/app/lib/types';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';


export function useScaleCharts() {
    const { user: authUser, isAuthLoading } = useAuth();
    
    const chartsCollectionRef = useMemoFirebase(() => {
      if (!firestore) return null;
      return collection(firestore, 'scaleCharts');
    }, [firestore]);
  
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
        if (!test || scaleCharts.length === 0) return undefined;
        let chartId = `${test.scaleChartType}_${sectionName}`;
        let chart = scaleCharts.find(c => c.id === chartId);

        // Fallback for "Math" vs "Mathematics"
        if (!chart && sectionName === 'Math') {
            chartId = `${test.scaleChartType}_Mathematics`;
            chart = scaleCharts.find(c => c.id === chartId);
        }
        
        return chart;
    }, [scaleCharts]);

    return {
        scaleCharts,
        isLoading: isAuthLoading || isChartsLoading,
        error,
        addOrUpdateScaleCharts,
        deleteScaleChart,
        getChartForTest,
    };
}
