'use client';
import { useEffect, useState } from 'react';
import type { Test, TestSection } from '@/app/lib/types';
import { useFirestore, useCollection, useMemoFirebase, errorEmitter, FirestorePermissionError } from '@/firebase';
import { collection, doc, getDocs, writeBatch } from 'firebase/firestore';

export function useTests() {
  const firestore = useFirestore();
  const [tests, setTests] = useState<Test[]>([]);
  const [isSectionsLoading, setIsSectionsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const testsCollectionRef = useMemoFirebase(() => {
    if (!firestore) return null;
    return collection(firestore, 'tests');
  }, [firestore]);

  const { data: rawTests, isLoading: isTestsLoading, error: testsError } = useCollection<Omit<Test, 'sections'>>(testsCollectionRef);

  useEffect(() => {
    let isMounted = true;

    const fetchSectionsForTests = async () => {
      if (!rawTests || !firestore) {
        // If rawTests is null or undefined, there's nothing to do yet.
        // If it's an empty array, we'll handle that below.
        if (!isTestsLoading) {
           setTests([]); // Ensure tests is empty if rawTests is null/empty and not loading
        }
        return;
      }
      
      if (rawTests.length === 0) {
        setTests([]);
        setIsSectionsLoading(false);
        return;
      }

      setIsSectionsLoading(true);

      try {
        const testsWithSectionsPromises = rawTests.map(async (test) => {
          const sectionsCollectionRef = collection(firestore, 'tests', test.id, 'sections');
          const sectionsSnapshot = await getDocs(sectionsCollectionRef);
          const sections = sectionsSnapshot.docs.map(doc => doc.data() as TestSection);
          return { ...test, sections };
        });

        const combinedTests = await Promise.all(testsWithSectionsPromises);
        
        if (isMounted) {
          setTests(combinedTests);
          setError(null);
        }
      } catch (e: any) {
        console.error("Failed to fetch sections:", e);
        if (isMounted) {
          setError(e);
          setTests(rawTests.map(t => ({ ...t, sections: [] }))); // Fallback
        }
      } finally {
        if (isMounted) {
          setIsSectionsLoading(false);
        }
      }
    };

    fetchSectionsForTests();

    return () => {
      isMounted = false;
    };
  }, [rawTests, firestore, isTestsLoading]); // Depend on rawTests to trigger section fetching

  useEffect(() => {
    if (testsError) {
      setError(testsError);
    }
  }, [testsError]);

  const addOrUpdateTests = (testsToProcess: { test: Omit<Test, 'sections'>, sections: TestSection[] }[]) => {
    if (!firestore) {
      console.error("Firestore not available");
      setError(new Error("Firestore not available"));
      return;
    }
    
    const batch = writeBatch(firestore);

    testsToProcess.forEach(({ test, sections }) => {
      const testRef = doc(firestore, 'tests', test.id);
      
      // Firestore doesn't store 'sections' in the parent doc.
      const testDataForFirestore = {
        id: test.id,
        bookId: test.bookId,
        testNumber: test.testNumber,
        version: test.version,
        title: test.title,
        importedBy: test.importedBy,
        importedAt: test.importedAt,
      };

      batch.set(testRef, testDataForFirestore, { merge: true });

      sections.forEach(section => {
        const sectionRef = doc(firestore, 'tests', test.id, 'sections', section.id);
        batch.set(sectionRef, section);
      });
    });

    batch.commit().catch(e => {
        console.error("Batch write failed:", e);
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
    isLoading: isTestsLoading || isSectionsLoading,
    error,
    addOrUpdateTests,
  };
}
