
'use client';
import { createContext, useContext, useMemo, ReactNode, useCallback, useState, useEffect } from 'react';
import type { User, Invitation, UserRole } from '@/app/lib/types';
import { useFirestore, useCollection, useDoc, useMemoFirebase, useAuth } from '@/firebase';
import { collection, doc, setDoc, deleteDoc, query, where, getDocs, writeBatch } from 'firebase/firestore';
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
    const [educatorStudents, setEducatorStudents] = useState<User[]>([]);
    const [isLoadingEducatorStudents, setIsLoadingEducatorStudents] = useState(false);

    const isPrivilegedUser = authUser?.role === 'Admin' || authUser?.role === 'Super Admin';
    
    // Primary hook for fetching all users (for admins)
    const usersCollectionRef = useMemoFirebase(() => {
        if (!firestore || !isPrivilegedUser) return null;
        return collection(firestore, 'users');
    }, [firestore, isPrivilegedUser]);
    const { data: allUsers, isLoading: isUsersLoading, error: allUsersError } = useCollection<User>(usersCollectionRef);

    // Fetch the logged-in educator's data specifically to get their student list
    const educatorDocRef = useMemoFirebase(() => {
        if (!firestore || authUser?.role !== 'Educator') return null;
        return doc(firestore, 'users', authUser.id);
    }, [firestore, authUser]);
    const { data: educatorData, isLoading: isEducatorLoading } = useDoc<User>(educatorDocRef);

    // Fetch the students assigned to the educator
    useEffect(() => {
        if (educatorData && 'assignedStudentIds' in educatorData && educatorData.assignedStudentIds.length > 0) {
            setIsLoadingEducatorStudents(true);
            const studentIds = educatorData.assignedStudentIds;
            const studentsQuery = query(collection(firestore!, 'users'), where('id', 'in', studentIds));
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
        const firestoreUsers = allUsers || [];
        const combinedUsers = new Map<string, User>();

        // Add mock users first
        MOCK_USERS.forEach(mockUser => {
            combinedUsers.set(mockUser.id, mockUser);
        });

        // Then overwrite with real users from firestore
        firestoreUsers.forEach(user => {
            combinedUsers.set(user.id, user);
        });

        // For educators, add their specific students
        if (authUser?.role === 'Educator') {
            if (authUser) combinedUsers.set(authUser.id, authUser);
            educatorStudents.forEach(student => {
                combinedUsers.set(student.id, student);
            });
        }
        
        // For students, ensure their own data is present
        if (authUser?.role === 'Student') {
            if (authUser) combinedUsers.set(authUser.id, authUser);
        }

        return Array.from(combinedUsers.values());
    }, [allUsers, authUser, educatorStudents]);

    const isLoading = isAuthLoading || isUsersLoading || isEducatorLoading || isLoadingEducatorStudents;
    const error = allUsersError;

    const addUser = useCallback(async (invitation: Invitation) => {
        const existingUser = users.find(user => user.email.toLowerCase() === invitation.email.toLowerCase());
        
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
