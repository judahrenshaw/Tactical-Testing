'use client';
import { createContext, useContext, useMemo, ReactNode, useCallback, useState } from 'react';
import type { User, Invitation, UserRole } from '@/app/lib/types';
import { useFirestore, useCollection, useMemoFirebase, useAuth } from '@/firebase';
import { collection, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { useToast } from '@/hooks/use-toast';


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

// This function will now be responsible for creating the invitation document
// which in turn triggers the email extension.
const createInvitationDocument = async (firestore: any, invitation: Invitation) => {
    try {
        const invitationRef = doc(firestore, 'invitations', invitation.email);
        
        // The document that will trigger the email extension.
        // It includes the 'to' address and the template information.
        await setDoc(invitationRef, {
            ...invitation,
            to: [invitation.email], // Ensure 'to' is an array
            template: {
                name: 'invitation',
                data: {
                    name: invitation.name,
                    role: invitation.role,
                    // The signInLink will be generated and added by a separate function
                    // or can be a static link to your app's signup page.
                    // For now, we'll send a placeholder.
                    signInLink: window.location.origin,
                },
            },
        });
    } catch (error) {
        console.error('Error creating invitation document:', error);
        throw error;
    }
};


export function UsersProvider({ children }: { children: ReactNode }) {
    const firestore = useFirestore();
    const { toast } = useToast();
    const { user: authUser, isAuthLoading } = useAuth();
    const [invitationToResend, setInvitationToResend] = useState<Invitation | null>(null);
    
    const shouldFetchAll = authUser?.role === 'Admin' || authUser?.role === 'Super Admin';

    const usersCollectionRef = useMemoFirebase(() => {
        if (!firestore || !shouldFetchAll) return null;
        return collection(firestore, 'users');
    }, [firestore, shouldFetchAll]);

    const { data: allUsers, isLoading: isUsersLoading, error } = useCollection<User>(usersCollectionRef);

    const users = useMemo(() => {
        if (shouldFetchAll) return allUsers || [];
        if (authUser) return [authUser];
        return [];
    }, [shouldFetchAll, allUsers, authUser]);

    const isLoading = isAuthLoading || (shouldFetchAll && isUsersLoading);

    const addUser = useCallback(async (invitation: Invitation) => {
        if (!firestore) {
            toast({
                variant: 'destructive',
                title: 'Error',
                description: 'Database service is not available.',
            });
            return;
        }

        const userExists = users.some(user => user.email.toLowerCase() === invitation.email.toLowerCase());
        
        if (userExists) {
            setInvitationToResend(invitation);
        } else {
            try {
                // Instead of calling an API, we now create the doc directly from the client
                await createInvitationDocument(firestore, invitation);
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
        }

    }, [users, toast, firestore]);

    const confirmResend = async () => {
        if (invitationToResend && firestore) {
            try {
                await createInvitationDocument(firestore, invitationToResend);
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
