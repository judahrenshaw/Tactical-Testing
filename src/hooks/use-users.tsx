'use client';
import { createContext, useContext, useMemo, ReactNode, useCallback } from 'react';
import type { User, Invitation } from '@/app/lib/types';
import { useFirestore, useCollection, useMemoFirebase, useAuth } from '@/firebase';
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
    const firestore = useFirestore();
    const { user: authUser, isAuthLoading } = useAuth();
    
    // Only admins should fetch all users. Other roles will get an empty array 
    // and rely on specific queries if they need to see other users (e.g. an educator fetching their students).
    const shouldFetchAll = authUser?.role === 'Admin' || authUser?.role === 'Super Admin';

    const usersCollectionRef = useMemoFirebase(() => {
        if (!firestore || !shouldFetchAll) return null;
        return collection(firestore, 'users');
    }, [firestore, shouldFetchAll]);

    const { data: allUsers, isLoading: isUsersLoading, error } = useCollection<User>(usersCollectionRef);

    // If the current user is not an admin, the 'users' list will just be themselves.
    const users = useMemo(() => {
        if (shouldFetchAll) return allUsers || [];
        if (authUser) return [authUser];
        return [];
    }, [shouldFetchAll, allUsers, authUser]);

    const isLoading = isAuthLoading || (shouldFetchAll && isUsersLoading);


    const addUser = useCallback((newUser: Partial<User>) => {
        if (!firestore || !newUser.email) {
            console.error("Firestore not available or user email is missing for invitation");
            return;
        }
        
        // Create an invitation document instead of a user document
        const invitationRef = doc(firestore, 'invitations', newUser.email);
        const invitationData: Invitation = {
            name: newUser.name!,
            email: newUser.email!,
            role: newUser.role!,
            // Include other fields as needed
            ...('accommodations' in newUser && { accommodations: (newUser as any).accommodations }),
            ...('assignedStudentIds' in newUser && { assignedStudentIds: (newUser as any).assignedStudentIds }),
        };

        setDoc(invitationRef, invitationData).catch(serverError => {
            const contextualError = new FirestorePermissionError({
                path: invitationRef.path,
                operation: 'create',
                requestResourceData: invitationData
            });
            errorEmitter.emit('permission-error', contextualError);
        });
    }, [firestore]);

    const updateUser = useCallback((updatedUser: User) => {
        if (!firestore) {
          console.error("Firestore not available");
          return;
        }
        const userRef = doc(firestore, 'users', updatedUser.id);
        setDoc(userRef, updatedUser, { merge: true }).catch(serverError => {
            const contextualError = new FirestorePermissionError({
                path: userRef.path,
                operation: 'update',
                requestResourceData: updatedUser
            });
            errorEmitter.emit('permission-error', contextualError);
        });
      }, [firestore]);
    
      const deleteUser = useCallback((userId: string) => {
        if (!firestore) {
          console.error("Firestore not available");
          return;
        }
        const userRef = doc(firestore, 'users', userId);
        deleteDoc(userRef).catch(serverError => {
            const contextualError = new FirestorePermissionError({
                path: userRef.path,
                operation: 'delete'
            });
            errorEmitter.emit('permission-error', contextualError);
        });
      }, [firestore]);

    const contextValue = useMemo(() => ({
        users,
        isLoading,
        error,
        addUser,
        updateUser,
        deleteUser,
    }), [users, isLoading, error, addUser, updateUser, deleteUser]);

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
