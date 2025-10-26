
'use client';
import { createContext, useContext, useMemo, ReactNode, useCallback, useState } from 'react';
import type { User, Invitation, UserRole } from '@/app/lib/types';
import { useFirestore, useCollection, useMemoFirebase, useAuth } from '@/firebase';
import { collection, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { useToast } from '@/hooks/use-toast';
import { MOCK_USERS } from '@/app/lib/mock-data';


// This function now calls our internal API route
const sendInvitationEmail = async (invitation: Invitation) => {
  console.log('Attempting to send invitation via API:', invitation);
  try {
    const response = await fetch('/api/send-invitation', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(invitation),
    });

    const responseBody = await response.json();

    if (!response.ok) {
        console.error('API responded with an error:', responseBody);
        throw new Error(responseBody.error || `Request failed with status ${response.status}`);
    }

    console.log('API response successful:', responseBody);
    return responseBody;
  } catch (error) {
    console.error('Fetch call to /api/send-invitation failed:', error);
    throw error;
  }
};


interface UsersContextType {
    users: User[];
    isLoading: boolean;
    error: Error | null;
    addUser: (invitation: Invitation) => void;
    updateUser: (user: User) => void;
    deleteUser: (userId: string) => void;
    invitationToResend: Invitation | null;
    confirmResend: () => void;
    cancelResend: () => void;
}

const UsersContext = createContext<UsersContextType | null>(null);


export function UsersProvider({ children }: { children: ReactNode }) {
    const firestore = useFirestore();
    const { toast } = useToast();
    const { user: authUser, isAuthLoading } = useAuth();
    const [invitationToResend, setInvitationToResend] = useState<Invitation | null>(null);
    
    const shouldFetchAll = authUser?.role === 'Admin' || authUser?.role === 'Super Admin';

    const usersCollectionRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return collection(firestore, 'users');
    }, [firestore]);

    const { data: allUsers, isLoading: isUsersLoading, error } = useCollection<User>(usersCollectionRef);

    const users = useMemo(() => {
        const firestoreUsers = allUsers || [];
        const combinedUsers = [...firestoreUsers];
        const firestoreUserEmails = new Set(firestoreUsers.map(u => u.email));

        // Add mock users only if they don't already exist in Firestore
        MOCK_USERS.forEach(mockUser => {
            if (!firestoreUserEmails.has(mockUser.email)) {
                combinedUsers.push(mockUser);
            }
        });

        if (shouldFetchAll) return combinedUsers;
        if (authUser) return [authUser]; // Should be found in combined
        return [];
    }, [shouldFetchAll, allUsers, authUser]);

    const isLoading = isAuthLoading || isUsersLoading;

    const addUser = useCallback(async (invitation: Invitation) => {
        const existingUser = users.find(user => user.email.toLowerCase() === invitation.email.toLowerCase());
        
        // If user is a mock user, we're "activating" them. If they are a real user, we might resend invitation.
        if (existingUser && existingUser.status === 'active') {
            setInvitationToResend(invitation);
            return;
        }

        try {
            await sendInvitationEmail(invitation);
            toast({
                title: 'Invitation Sent',
                description: `${invitation.email} has been invited to join as a ${invitation.role}.`,
            });
        } catch (error) {
            toast({
                variant: 'destructive',
                title: 'Failed to Send Invitation',
                description: (error as Error).message || 'An unknown error occurred.',
            });
        }

    }, [users, toast]);

    const confirmResend = async () => {
        if (invitationToResend) {
            try {
                await sendInvitationEmail(invitationToResend);
                toast({
                    title: 'Invitation Resent',
                    description: `A new invitation email has been sent to ${invitationToResend.email}.`,
                });
            } catch (error) {
                 toast({
                    variant: 'destructive',
                    title: 'Failed to Resend Invitation',
                    description: (error as Error).message || 'An unknown error occurred.',
                });
            } finally {
                setInvitationToResend(null);
            }
        }
    };

    const cancelResend = () => {
        setInvitationToResend(null);
    }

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
        invitationToResend,
        confirmResend,
        cancelResend
    }), [users, isLoading, error, addUser, updateUser, deleteUser, invitationToResend]);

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
