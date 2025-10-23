'use client';
import { useTestsContext } from "@/contexts/tests-context";
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection } from 'firebase/firestore';
import type { Test } from '@/app/lib/types';


// This hook now only contains the admin-specific logic that was in the provider.
// Student/Educator pages will fetch their own test data.
export function useTests() {
  return useTestsContext();
}

// A new hook for components that need to fetch tests but are not for admins.
// This is more efficient and respects security rules.
export function useStudentTests() {
    const firestore = useFirestore();
    
    const testsCollectionRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return collection(firestore, 'tests');
    }, [firestore]);

    const { data, isLoading, error } = useCollection<Test>(testsCollectionRef);

    return { tests: data || [], isLoading, error };
}
