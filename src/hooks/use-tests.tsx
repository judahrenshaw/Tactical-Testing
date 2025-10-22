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

  const { data: rawTests, isLoading: isTestsLoading, error: testsError } = useCollection<Omit<Test, 'sections'>>(testsCollectionRef);

  useEffect(() => {
    if (testsError) {
        setError(testsError);
        setIsLoading(false);
        return;
    }

    if (isTestsLoading) {
      setIsLoading(true);
      return;
    }

    if (!rawTests) {
      // This can happen if the collection is empty or not yet loaded.
      setTests([]);
      setIsLoading(false);
      return;
    }
    
    // If rawTests is an empty array, we are done.
    if (rawTests.length === 0) {
        setTests([]);
        setIsLoading(false);
        return;
    }

    let isMounted = true;

    const fetchSectionsForAllTests = async () => {
      // Set loading to true at the start of the async operation
      if (isMounted) setIsLoading(true);

      try {
        const testsWithSections = await Promise.all(
          rawTests.map(async (test) => {
            const sectionsCollectionRef = collection(firestore, 'tests', test.id, 'sections');
            const sectionsSnapshot = await getDocs(sectionsCollectionRef);
            const sections = sectionsSnapshot.docs.map(doc => doc.data() as TestSection);
            return { ...test, sections };
          })
        );
        
        if (isMounted) {
          setTests(testsWithSections);
          setError(null);
        }
      } catch (e) {
        console.error("Failed to fetch sections:", e);
        if (isMounted) {
          setError(e as Error);
          // Fallback to tests without sections on error
          setTests(rawTests.map(t => ({ ...t, sections: [] })));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchSectionsForAllTests();

    return () => {
      isMounted = false;
    };
  }, [rawTests, isTestsLoading, testsError, firestore]);


  const addOrUpdateTests = (testsToProcess: { test: Omit<Test, 'sections'>, sections: TestSection[] }[]) => {
    if (!firestore) {
      console.error("Firestore not available");
      setError(new Error("Firestore not available"));
      return;
    }
    
    const batch = writeBatch(firestore);

    testsToProcess.forEach(({ test, sections }) => {
      const testRef = doc(firestore, 'tests', test.id);
      
      const { sections: _, ...testData } = test as any;
      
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
