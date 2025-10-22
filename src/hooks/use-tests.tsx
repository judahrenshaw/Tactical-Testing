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
    // This effect now exclusively handles the multi-stage loading logic
    let isMounted = true;

    const fetchAllSectionsAndCombine = async () => {
      if (!rawTests) {
        // This case handles when rawTests is null (initial load) or becomes null.
        if (!isTestsLoading) {
            // If not loading and rawTests is null, means empty collection or error.
            setTests([]);
            setIsLoading(false);
            if(testsError) setError(testsError);
        }
        // else, still waiting for rawTests, so isLoading should be true.
        return;
      }
      
      if (rawTests.length === 0) {
        setTests([]);
        setIsLoading(false);
        return;
      }

      setIsLoading(true); // Explicitly set loading for the section fetching stage

      try {
        const testsWithSectionsPromises = rawTests.map(async (test) => {
          if (!firestore) return { ...test, sections: [] };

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
          // Fallback to tests without sections on error to not block UI completely
          setTests(rawTests.map(t => ({ ...t, sections: [] })));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchAllSectionsAndCombine();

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
