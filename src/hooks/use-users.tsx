'use client';
import { createContext, useContext, useMemo, ReactNode } from 'react';
import type { User } from '@/app/lib/types';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';


interface UsersContextType {
    users: User[];
    isLoading: boolean;
    error: Error | null;
    addUser: (newUser: Partial<User>) => void;
    updateUser: (updatedUser: User) => void;
    deleteUser: (userId: string) => void;
}

const UsersContext = createContext<UsersContextType | null>(null);


export function UsersProvider({ children }: { children: ReactNode }) {
    console.log("[UsersProvider] Initializing...");
    const firestore = useFirestore();

    const usersCollection = useMemoFirebase(() => {
        if (!firestore) return null;
        console.log("[UsersProvider] Creating collection query for 'users'.");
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

    const contextValue = useMemo(() => ({
        users: users || [],
        isLoading,
        error,
        addUser,
        updateUser,
        deleteUser,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }), [users, isLoading, error]);

    return (
        <UsersContext.Provider value={contextValue}>
            {children}
        </UsersContext.Provider>
    );
}

export function useUsers() {
    const context = useContext(UsersContext);
    if (!context) {
        throw new Error('useUsers must be used within a UsersProvider');
    }
    return context;
}
