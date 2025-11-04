'use client';

import { useEffect, useCallback, ReactNode } from 'react';
import { onAuthStateChanged, Unsubscribe } from 'firebase/auth';
import { doc, onSnapshot, setDoc, getDoc } from 'firebase/firestore';
import { useAuth } from '@/contexts/auth-context';
import { User, UserRole } from '@/lib/types';
import { useUI } from '@/contexts/ui-context';
import { auth, firestore } from '@/firebase/config';

export function AuthListener({ children }: { children: ReactNode }) {
  const { setUser, setRole, setLoading, setIsReady, role } = useAuth();
  const { toast } = useUI();

  const fetchUserProfile = useCallback(async (firebaseUser) => {
    console.log('AuthListener: fetchUserProfile called for user:', firebaseUser.uid);
    try {
      const userDocRef = doc(firestore, 'users', firebaseUser.uid);
      const userDoc = await getDoc(userDocRef);

      if (userDoc.exists()) {
        console.log('AuthListener: User profile exists in Firestore.');
        return userDoc.data() as User;
      }

      console.log('AuthListener: User profile does not exist, creating new one.');
      const { uid, email, displayName, photoURL } = firebaseUser;
      const newUser = {
        id: uid,
        email: email || '',
        name: displayName || 'New User',
        avatar: photoURL || '',
        role: 'Student',
        status: 'active',
        accommodations: {
          timeMultiplier: 1,
          optionalScience: false,
          optionalWriting: false,
        },
      };
      await setDoc(userDocRef, newUser);
      console.log('AuthListener: New user profile created.');
      return newUser;
    } catch (error) {
      console.error('AuthListener: Error fetching or creating user profile:', error);
      toast({ variant: 'destructive', title: 'Error', description: 'Could not fetch user profile.' });
      return null;
    }
  }, [toast]);

  useEffect(() => {
    let unsubSnapshot: Unsubscribe | undefined;
    console.log('AuthListener: useEffect mounting, setting up onAuthStateChanged listener.');

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      console.log('AuthListener: onAuthStateChanged callback triggered.');
      try {
        unsubSnapshot?.();

        if (firebaseUser) {
          console.log('AuthListener: firebaseUser is present:', firebaseUser.uid);
          const userProfile = await fetchUserProfile(firebaseUser);
          if (userProfile) {
            console.log('AuthListener: User profile fetched successfully:', userProfile);
            const token = await firebaseUser.getIdTokenResult();
            const userRole = (token.claims.role as UserRole) || userProfile.role;
            console.log('AuthListener: User role determined as:', userRole);

            setUser(userProfile);
            setRole(userRole);

            const userDocRef = doc(firestore, 'users', firebaseUser.uid);
            unsubSnapshot = onSnapshot(userDocRef, async (doc) => {
              if (doc.exists()) {
                const updatedUser = doc.data() as User;
                console.log('AuthListener: Firestore snapshot received for user:', updatedUser);
                setUser(updatedUser);
                if (updatedUser.role !== role) {
                  console.log('AuthListener: User role updated in Firestore, setting new role:', updatedUser.role);
                  setRole(updatedUser.role);
                }
              }
            });
          }
        } else {
          console.log('AuthListener: firebaseUser is not present. User is signed out.');
          setUser(null);
          setRole(null);
        }
      } catch (error) {
        console.error('AuthListener: Error in onAuthStateChanged:', error);
        toast({ variant: 'destructive', title: 'Error', description: 'An error occurred during authentication.' });
      } finally {
        console.log('AuthListener: onAuthStateChanged finished, setting loading and ready states.');
        setLoading(false);
        setIsReady(true);
      }
    });

    return () => {
      console.log('AuthListener: useEffect unmounting, cleaning up listeners.');
      unsubAuth();
      unsubSnapshot?.();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchUserProfile, toast, setRole, setUser, setLoading, setIsReady]);

  return <>{children}</>;
}
