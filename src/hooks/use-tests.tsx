'use client';
import { useEffect, useState } from 'react';
import type { Test, TestSection } from '@/app/lib/types';
import { useFirestore, useCollection, useMemoFirebase, errorEmitter, FirestorePermissionError } from '@/firebase';
import { collection, doc, setDoc, getDocs, writeBatch } from 'firebase/firestore';

export function useTests() {
  const firestore = useFirestore();
  const [tests, setTests] = useState<Test[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const testsCollectionRef = useMemoFirebase(() => {
    if (!firestore) return null;
    return collection(firestore, 'tests');
  }, [firestore]);

  const { data: rawTests, isLoading: isTestsLoading, error: testsError } = useCollection<Test>(testsCollectionRef);

  useEffect(() => {
    if (!isTestsLoading && rawTests && firestore) {
      const fetchAllSections = async () => {
        setIsLoading(true);
        const testsWithSections: Test[] = [];
        for (const test of rawTests) {
          const sectionsCollectionRef = collection(firestore, 'tests', test.id, 'sections');
          try {
            const sectionsSnapshot = await getDocs(sectionsCollectionRef);
            const sections = sectionsSnapshot.docs.map(doc => doc.data() as TestSection);
            testsWithSections.push({ ...test, sections });
          } catch (e) {
             console.error(`Failed to fetch sections for test ${test.id}`, e);
             // Add test even if sections fail, but with empty sections array
             testsWithSections.push({ ...test, sections: [] });
          }
        }
        setTests(testsWithSections);
        setIsLoading(false);
      };
      fetchAllSections();
    } else if (!isTestsLoading) {
        setIsLoading(false);
        if(testsError) setError(testsError);
    }
  }, [rawTests, isTestsLoading, firestore, testsError]);


  const addOrUpdateTests = (testsToProcess: { test: Omit<Test, 'sections'>, sections: TestSection[] }[]) => {
    if (!firestore) {
      console.error("Firestore not available");
      return;
    }
    
    const batch = writeBatch(firestore);

    testsToProcess.forEach(({ test, sections }) => {
      const testRef = doc(firestore, 'tests', test.id);
      batch.set(testRef, test, { merge: true });

      sections.forEach(section => {
        const sectionRef = doc(firestore, 'tests', test.id, 'sections', section.id);
        batch.set(sectionRef, section);
      });
    });

    batch.commit().catch(e => {
        const contextualError = new FirestorePermissionError({
            path: 'batch operation', // path is tricky for batch
            operation: 'write',
            requestResourceData: testsToProcess
        });
        errorEmitter.emit('permission-error', contextualError);
    });
  };

  return {
    tests: tests || [],
    isLoading,
    error,
    addOrUpdateTests,
  };
}
