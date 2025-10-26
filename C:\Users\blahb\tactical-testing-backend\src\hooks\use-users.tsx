
'use client';
import { createContext, useContext, useMemo, ReactNode, useCallback, useState, useEffect } from 'react';
import type { User, Invitation, UserRole, Student } from '@/app/lib/types';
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
    deleteUser: (user: User) => void;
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

    useEffect(() => {
      if (allUsersError) {
        console.error("Error fetching users collection:", allUsersError);
      }
      if (invitesError) {
        console.error("Error fetching invitations collection:", invitesError);
      }
    }, [allUsersError, invitesError]);


    // State and hooks for educator's specific students
    const [educatorStudents, setEducatorStudents] = useState<User[]>([]);
    const [isLoadingEducatorStudents, setIsLoadingEducatorStudents] = useState(false);

    const educatorDocRef = useMemoFirebase(() => {
        if (!firestore || authUser?.role !== 'Educator' || !authUser.id) return null;
        return doc(firestore, 'users', authUser.id);
    }, [firestore, authUser]);
    const { data: educatorData, isLoading: isEducatorLoading } = useDoc<User>(educatorDocRef);

    useEffect(() => {
        if (firestore && educatorData && 'assignedStudentIds' in educatorData && educatorData.assignedStudentIds.length > 0) {
            setIsLoadingEducatorStudents(true);
            const studentIds = educatorData.assignedStudentIds;
            const studentsQuery = query(collection(firestore, 'users'), where('__name__', 'in', studentIds));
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
             // Add active users from the 'users' collection first
            (allUsers || []).forEach(user => {
                combinedUsers.set(user.id, user);
            });

            // Add pending users from 'invitations' only if they haven't been processed
            (allInvitations || []).forEach(invite => {
                const isAlreadyActive = (allUsers || []).some(u => u.email.toLowerCase() === invite.email.toLowerCase());
                if (!isAlreadyActive) {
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
                    combinedUsers.set(pendingUser.id, pendingUser);
                }
            });

        }
        // For educators, add their specific students and themselves
        else if (authUser?.role === 'Educator') {
            if (authUser) combinedUsers.set(authUser.id, authUser as User);
            educatorStudents.forEach(student => {
                combinedUsers.set(student.id, student);
            });
        } 
        // For students, ensure their own data is present
        else if (authUser?.role === 'Student') {
            if (authUser) combinedUsers.set(authUser.id, authUser as User);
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
    
      const deleteUser = useCallback(async (userToDelete: User) => {
        if (!firestore) {
          console.error("Firestore not available");
          return;
        }
        
        const batch = writeBatch(firestore);
        
        // If the user has a proper UID (not an email), they are an active user
        if (userToDelete.status === 'active') {
            const userRef = doc(firestore, 'users', userToDelete.id);
            batch.delete(userRef);
        }
        
        // Also delete their invitation doc, which is keyed by email
        const invitationRef = doc(firestore, 'invitations', userToDelete.email);
        batch.delete(invitationRef);

        try {
            await batch.commit();
            toast({
                title: 'User Deleted',
                description: `${userToDelete.name} has been removed from the system.`,
            });
        } catch (e) {
            console.error("Failed to delete user:", e)
            const contextualError = new FirestorePermissionError({
                path: `/users/${userToDelete.id} and /invitations/${userToDelete.email}`,
                operation: 'delete'
            });
            errorEmitter.emit('permission-error', contextualError);
        }
      }, [firestore, toast]);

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
