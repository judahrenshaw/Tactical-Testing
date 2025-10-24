'use client';
import { createContext, useContext, useMemo, ReactNode, useCallback } from 'react';
import type { User, Invitation, UserRole } from '@/app/lib/types';
import { useFirestore, useCollection, useMemoFirebase, useAuth } from '@/firebase';
import { collection, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';


interface UsersContextType {
    users: User[];
    isLoading: boolean;
    error: Error | null;
    addUser: (invitation: Invitation) => void;
    updateUser: (user: User) => void;
    deleteUser: (userId: string) => void;
}

const UsersContext = createContext<UsersContextType | null>(null);

async function sendInvitationEmail(invitation: Invitation) {
    try {
        const response = await fetch('/api/send-invitation', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(invitation),
        });

        if (!response.ok) {
            const errorBody = await response.json();
            throw new Error(errorBody.error || 'Failed to send email');
        }
    } catch (error) {
        console.error("Error sending invitation email:", error);
        // Optionally, show a toast to the admin that the email failed to send
    }
}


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


    const addUser = useCallback((invitation: Invitation) => {
        if (!firestore || !invitation.email) {
            console.error("Firestore not available or invitation email is missing");
            return;
        }

        const invitationRef = doc(firestore, 'invitations', invitation.email);
        
        // First, create the invitation document in Firestore
        setDoc(invitationRef, invitation).then(() => {
            // After successfully creating the doc, send the email
            sendInvitationEmail(invitation);
        }).catch(serverError => {
            const contextualError = new FirestorePermissionError({
                path: invitationRef.path,
                operation: 'create',
                requestResourceData: invitation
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
        // This is a simplification. A real app would need a Cloud Function
        // to delete the corresponding Firebase Auth user.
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
