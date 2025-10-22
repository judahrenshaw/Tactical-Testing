'use client';
import { useEffect, useState, useMemo } from 'react';
import type { Test, TestSection } from '@/app/lib/types';
import { useFirestore, useCollection, useMemoFirebase, errorEmitter, FirestorePermissionError, useUser } from '@/firebase';
import { collection, doc, getDocs, writeBatch, deleteDoc } from 'firebase/firestore';

export function useTests() {
  const firestore = useFirestore();
  const { user } = useUser();
  const [tests, setTests] = useState<Test[]>([]);
  const [error, setError] = useState<Error | null>(null);

  const [isTestsLoading, setIsTestsLoading] = useState(true);
  const [isSectionsLoading, setIsSectionsLoading] = useState(true);
  
  const testsCollectionRef = useMemoFirebase(() => {
    // This is the critical guard. Only create the query if a user is logged in.
    if (!firestore || !user) return null;
    return collection(firestore, 'tests');
  }, [firestore, user]);

  const { data: rawTests, error: testsError } = useCollection<Omit<Test, 'sections'>>(testsCollectionRef);

  useEffect(() => {
    if (testsError) {
      setError(testsError);
      setIsTestsLoading(false);
      setIsSectionsLoading(false);
    }
  }, [testsError]);

  useEffect(() => {
    // If the user logs out, or if the initial state has no user, reset the tests.
    if (!user) {
      setTests([]);
      setIsTestsLoading(false);
      setIsSectionsLoading(false);
      return;
    }

    if (rawTests !== null) {
      setIsTestsLoading(false);
    }
  }, [rawTests, user]);

  useEffect(() => {
    let isMounted = true;
    const fetchSections = async () => {
      // Do not run if there is no firestore, no rawTests, or if tests are still loading.
      if (!firestore || rawTests === null || isTestsLoading) {
          if (rawTests === null && !isTestsLoading) {
              setTests([]);
              setIsSectionsLoading(false);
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
        if (isMounted) {
          const contextualError = new FirestorePermissionError({
            operation: 'list',
            path: `tests/.../sections`,
          });
          setError(contextualError);
          errorEmitter.emit('permission-error', contextualError);
          setTests(rawTests.map(t => ({ ...t, sections: [] }))); // Fallback with empty sections
        }
      } finally {
        if (isMounted) {
          setIsSectionsLoading(false);
        }
      }
    };
  
    fetchSections();
  
    return () => {
      isMounted = false;
    };
  }, [rawTests, firestore, isTestsLoading]);
  

  const addOrUpdateTests = (testsToProcess: { test: Omit<Test, 'sections'>, sections: TestSection[] }[]) => {
    if (!firestore) {
      console.error("Firestore not available");
      setError(new Error("Firestore not available"));
      return;
    }
    
    const batch = writeBatch(firestore);

    testsToProcess.forEach(({ test, sections }) => {
      const testRef = doc(firestore, 'tests', test.id);
      const { sections: _, ...testDataForFirestore } = test as Test;
      batch.set(testRef, testDataForFirestore, { merge: true });

      sections.forEach(section => {
        const sectionRef = doc(firestore, 'tests', test.id, 'sections', section.id);
        batch.set(sectionRef, section);
      });
    });

    batch.commit().catch(e => {
        const contextualError = new FirestorePermissionError({
            path: 'batch operation on /tests and /tests/.../sections',
            operation: 'write',
            requestResourceData: { tests: testsToProcess.map(t => t.test.id) }
        });
        setError(contextualError);
        errorEmitter.emit('permission-error', contextualError);
    });
  };

  const deleteTest = async (testId: string) => {
    if (!firestore) {
        console.error("Firestore not available");
        setError(new Error("Firestore not available"));
        return;
    }

    const batch = writeBatch(firestore);
    const testRef = doc(firestore, 'tests', testId);

    const sectionsRef = collection(firestore, 'tests', testId, 'sections');
    try {
        const sectionsSnapshot = await getDocs(sectionsRef);
        sectionsSnapshot.forEach(sectionDoc => {
            batch.delete(sectionDoc.ref);
        });

        batch.delete(testRef);

        await batch.commit();
    } catch(e) {
        const contextualError = new FirestorePermissionError({
            path: testRef.path,
            operation: 'delete',
        });
        setError(contextualError);
        errorEmitter.emit('permission-error', contextualError);
    }
  }

  return {
    tests,
    isLoading: !user ? false : isTestsLoading || isSectionsLoading, // if no user, not loading
    error,
    addOrUpdateTests,
    deleteTest,
  };
}
