'use client';
import { useMemo } from 'react';
import type { User, UserRole } from '@/app/lib/types';
import { useFirestore, useCollection, useMemoFirebase, errorEmitter, FirestorePermissionError } from '@/firebase';
import { collection, doc, setDoc, deleteDoc } from 'firebase/firestore';

export function useUsers() {
  const firestore = useFirestore();

  const usersCollection = useMemoFirebase(() => {
    if (!firestore) return null;
    return collection(firestore, 'users');
  }, [firestore]);

  const { data: users, isLoading, error } = useCollection<User>(usersCollection);

  const addUser = (newUser: Partial<User>) => {
    if (!firestore) {
      console.error("Firestore not available");
      return;
    }
    const id = `user_${Date.now()}`;
    const userWithId = { ...newUser, id } as User;
    
    const userRef = doc(firestore, 'users', id);
    setDoc(userRef, userWithId).catch(e => {
        const contextualError = new FirestorePermissionError({
            path: userRef.path,
            operation: 'create',
            requestResourceData: userWithId
        });
        errorEmitter.emit('permission-error', contextualError);
    });

    if (newUser.role === 'Admin' || newUser.role === 'Super Admin') {
        const roleCollectionName = newUser.role === 'Admin' ? 'roles_admin' : 'roles_super_admin';
        const roleDocRef = doc(firestore, roleCollectionName, id);
        setDoc(roleDocRef, { createdAt: new Date().toISOString() }).catch(e => {
            const contextualError = new FirestorePermissionError({
                path: roleDocRef.path,
                operation: 'create',
                requestResourceData: { createdAt: new Date().toISOString() }
            });
            errorEmitter.emit('permission-error', contextualError);
        });
    }
  };

  const updateUser = (updatedUser: User) => {
    if (!firestore) {
      console.error("Firestore not available");
      return;
    }
    const userRef = doc(firestore, 'users', updatedUser.id);
    setDoc(userRef, updatedUser, { merge: true }).catch(e => {
        const contextualError = new FirestorePermissionError({
            path: userRef.path,
            operation: 'update',
            requestResourceData: updatedUser
        });
        errorEmitter.emit('permission-error', contextualError);
    });
  };

  const deleteUser = (userId: string) => {
    if (!firestore) {
      console.error("Firestore not available");
      return;
    }
    const userRef = doc(firestore, 'users', userId);
    deleteDoc(userRef).catch(e => {
        const contextualError = new FirestorePermissionError({
            path: userRef.path,
            operation: 'delete'
        });
        errorEmitter.emit('permission-error', contextualError);
    });
  };

  return {
    users: users || [],
    isLoading,
    error,
    addUser,
    updateUser,
    deleteUser,
  };
}
