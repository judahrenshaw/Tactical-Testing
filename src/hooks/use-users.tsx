
'use client';
import { createContext, useContext, useMemo, ReactNode, useCallback, useState, useEffect } from 'react';
import type { User, Invitation, UserRole } from '@/app/lib/types';
import { useFirestore, useCollection, useDoc, useMemoFirebase, useAuth } from '@/firebase';
import { collection, doc, setDoc, deleteDoc, query, where, getDocs, writeBatch } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { useToast } from '@/hooks/use-toast';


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
    resendInvitation: (invitation: Invitation) => void;
}

const UsersContext = createContext<UsersContextType | null>(null);


export function UsersProvider({ children }: { children: ReactNode }) {
    const firestore = useFirestore();
    const { toast } = useToast();
    const { user: authUser, isAuthLoading } = useAuth();
    
    const isPrivilegedUser = authUser?.role === 'Admin' || authUser?.role === 'Super Admin';
    
    // Hooks for fetching all users and invitations (for admins)
    const usersCollectionRef = useMemoFirebase(() => {
        if (!firestore || !isPrivilegedUser) return null;
        return collection(firestore, 'users');
    }, [firestore, isPrivilegedUser]);
    const { data: allUsers, isLoading: isUsersLoading, error: allUsersError } = useCollection<User>(usersCollectionRef);

    const invitationsCollectionRef = useMemoFirebase(() => {
        if (!firestore || !isPrivilegedUser) return null;
        return collection(firestore, 'invitations');
    }, [firestore, isPrivilegedUser]);
    const { data: allInvitations, isLoading: isInvitesLoading, error: invitesError } = useCollection<Invitation>(invitationsCollectionRef);


    // State and hooks for educator's specific students
    const [educatorStudents, setEducatorStudents] = useState<User[]>([]);
    const [isLoadingEducatorStudents, setIsLoadingEducatorStudents] = useState(false);

    const educatorDocRef = useMemoFirebase(() => {
        if (!firestore || authUser?.role !== 'Educator' || !authUser?.uid) return null;
        return doc(firestore, 'users', authUser.uid);
    }, [firestore, authUser]);
    const { data: educatorData, isLoading: isEducatorLoading } = useDoc<User>(educatorDocRef);

    useEffect(() => {
        if (firestore && educatorData && 'assignedStudentIds' in educatorData && educatorData.assignedStudentIds.length > 0) {
            setIsLoadingEducatorStudents(true);
            const studentIds = (educatorData as Educator).assignedStudentIds;
            const studentsQuery = query(collection(firestore, 'users'), where('id', 'in', studentIds));
            getDocs(studentsQuery).then(snapshot => {
                const students = snapshot.docs.map(doc => doc.data() as User);
                setEducatorStudents(students);
                setIsLoadingEducatorStudents(false);
            }).catch(e => {
                console.error("Failed to fetch assigned students:", e);
                setIsLoadingEducatorStudents(false);
            });
        } else {
            setEducatorStudents([]);
        }
    }, [educatorData, firestore]);
    
    
    const users = useMemo(() => {
        const combinedUsers = new Map<string, User>();

        // For privileged users, merge active users and pending invitations
        if (isPrivilegedUser) {
            // Add pending users from invitations first
            (allInvitations || []).forEach(invite => {
                const pendingUser: User = {
                    id: invite.email, // Use email as temporary ID
                    email: invite.email,
                    name: invite.name,
                    role: invite.role,
                    status: 'pre-registered',
                    avatar: '',
                    ...((invite.role === 'Student' && invite.accommodations) && { accommodations: invite.accommodations }),
                    ...((invite.role === 'Educator' && invite.assignedStudentIds) && { assignedStudentIds: invite.assignedStudentIds }),
                } as User;
                 combinedUsers.set(pendingUser.email.toLowerCase(), pendingUser);
            });

            // Overwrite with active users from the main users collection, which have a final uid as their id
            (allUsers || []).forEach(user => {
                combinedUsers.set(user.email.toLowerCase(), user);
            });
        }
        // For educators, add their specific students and themselves
        else if (authUser?.role === 'Educator' && authUser) {
            combinedUsers.set(authUser.id, authUser as User);
            educatorStudents.forEach(student => {
                combinedUsers.set(student.id, student);
            });
        } 
        // For students, ensure their own data is present
        else if (authUser?.role === 'Student' && authUser) {
            combinedUsers.set(authUser.id, authUser as User);
        }

        return Array.from(combinedUsers.values());
    }, [allUsers, allInvitations, authUser, educatorStudents, isPrivilegedUser]);

    const isLoading = isAuthLoading || (isPrivilegedUser && (isUsersLoading || isInvitesLoading)) || isEducatorLoading || isLoadingEducatorStudents;
    const error = allUsersError || invitesError;

    const addUser = useCallback(async (invitation: Invitation) => {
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
    }, [toast]);
    
    const resendInvitation = useCallback(async (invitation: Invitation) => {
        try {
            await sendInvitationEmail(invitation);
            toast({
                title: 'Invitation Resent',
                description: `A new invitation email has been sent to ${invitation.email}.`,
            });
        } catch (error) {
             toast({
                variant: 'destructive',
                title: 'Failed to Resend Invitation',
                description: (error as Error).message || 'An unknown error occurred.',
            });
        }
    }, [toast]);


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
    
      const deleteUser = useCallback(async (userId: string) => {
        if (!firestore) {
          console.error("Firestore not available");
          return;
        }
        const userToDelete = users.find(u => u.id === userId || u.email === userId);

        if (!userToDelete) {
            toast({
                variant: 'destructive',
                title: 'Error',
                description: 'User not found for deletion.',
            });
            return;
        }

        const batch = writeBatch(firestore);

        // If the user is active, delete from 'users' collection
        if (userToDelete.status === 'active') {
            const userRef = doc(firestore, 'users', userToDelete.id);
            batch.delete(userRef);
        }
        
        // Always try to delete a corresponding invitation
        const invitationRef = doc(firestore, 'invitations', userToDelete.email);
        batch.delete(invitationRef);

        try {
            await batch.commit();
            toast({
                title: 'User Deleted',
                description: `${userToDelete.name} has been removed.`,
            });
        } catch (e) {
            const contextualError = new FirestorePermissionError({
                path: `/users/${userId} and/or /invitations/${userToDelete.email}`,
                operation: 'delete'
            });
            errorEmitter.emit('permission-error', contextualError);
            toast({
                variant: 'destructive',
                title: 'Error Deleting User',
                description: 'Could not delete user. See console for details.',
            });
        }
      }, [firestore, users, toast]);

    const contextValue = useMemo(() => ({
        users,
        isLoading,
        error,
        addUser,
        updateUser,
        deleteUser,
        resendInvitation
    }), [users, isLoading, error, addUser, updateUser, deleteUser, resendInvitation]);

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
