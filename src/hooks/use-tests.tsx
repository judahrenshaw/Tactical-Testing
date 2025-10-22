'use client';
import { useEffect, useState } from 'react';
import type { Test, TestSection } from '@/app/lib/types';
import { useFirestore, useCollection, useMemoFirebase, errorEmitter, FirestorePermissionError } from '@/firebase';
import { collection, doc, setDoc, getDocs, writeBatch, query } from 'firebase/firestore';

export function useTests() {
  const firestore = useFirestore();
  const [tests, setTests] = useState<Test[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const testsCollectionRef = useMemoFirebase(() => {
    if (!firestore) return null;
    return collection(firestore, 'tests');
  }, [firestore]);

  const { data: rawTests, isLoading: isTestsLoading, error: testsError } = useCollection<Omit<Test, 'sections'>>(testsCollectionRef);

  useEffect(() => {
    // If the initial test list is still loading, we are loading.
    if (isTestsLoading) {
      setIsLoading(true);
      return;
    }

    // If there was an error fetching the tests, set error and stop loading.
    if (testsError) {
      setError(testsError);
      setIsLoading(false);
      return;
    }

    // If loading is finished and there are no tests or no firestore, we're done.
    if (!rawTests || !firestore) {
      setTests([]);
      setIsLoading(false);
      return;
    }

    const fetchAllSections = async () => {
      // Set loading to true while we fetch subcollections
      setIsLoading(true);
      try {
        const testsWithSections: Test[] = await Promise.all(
          rawTests.map(async (test) => {
            const sectionsCollectionRef = collection(firestore, 'tests', test.id, 'sections');
            const sectionsSnapshot = await getDocs(sectionsCollectionRef);
            const sections = sectionsSnapshot.docs.map(doc => doc.data() as TestSection);
            return { ...test, sections };
          })
        );
        setTests(testsWithSections);
        setError(null);
      } catch (e) {
        console.error("Failed to fetch sections for tests:", e);
        setError(e as Error);
        setTests(rawTests.map(t => ({ ...t, sections: [] }))); // Fallback to tests without sections
      } finally {
        // This is the crucial part: ensure loading is set to false after everything.
        setIsLoading(false);
      }
    };

    fetchAllSections();
  }, [rawTests, isTestsLoading, firestore, testsError]);


  const addOrUpdateTests = (testsToProcess: { test: Omit<Test, 'sections'>, sections: TestSection[] }[]) => {
    if (!firestore) {
      console.error("Firestore not available");
      setError(new Error("Firestore not available"));
      return;
    }
    
    const batch = writeBatch(firestore);

    testsToProcess.forEach(({ test, sections }) => {
      const testRef = doc(firestore, 'tests', test.id);
      
      // We must not include the 'sections' array in the main test document
      const { sections: _, ...testData } = test as Test;
      
      batch.set(testRef, testData, { merge: true });

      sections.forEach(section => {
        const sectionRef = doc(firestore, 'tests', test.id, 'sections', section.id);
        batch.set(sectionRef, section);
      });
    });

    batch.commit().catch(e => {
        const contextualError = new FirestorePermissionError({
            path: 'batch operation on /tests',
            operation: 'write',
            requestResourceData: testsToProcess.map(t => t.test.id)
        });
        setError(contextualError);
        errorEmitter.emit('permission-error', contextualError);
    });
  };

  return {
    tests,
    isLoading,
    error,
    addOrUpdateTests,
  };
}
