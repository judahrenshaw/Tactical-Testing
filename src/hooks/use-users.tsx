
'use client';
import { createContext, useContext, useMemo, ReactNode, useCallback, useState, useEffect } from 'react';
import type { User, Invitation, UserRole, Student } from '@/app/lib/types';
import { useFirestore, useMemoFirebase } from '@/firebase';
import { useCollection } from '@/firebase/firestore/use-collection';
import { useDoc } from '@/firebase/firestore/use-doc';
import { useAuth } from '@/contexts/auth-context';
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
        headers: { 'Content-Type': 'application/json' },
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
    const { user: authUser, loading: isAuthLoading } = useAuth();

    const stableAuthUser = useMemo(() => {
        if (!authUser) return null;
        return { uid: authUser.uid, role: authUser.role };
    }, [authUser?.uid, authUser?.role]);

    const isPrivilegedUser = stableAuthUser?.role === 'Admin' || stableAuthUser?.role === 'Super Admin';
    
    const usersCollectionRef = useMemoFirebase(
        () => (firestore && isPrivilegedUser ? collection(firestore, 'users') : null),
        [firestore, isPrivilegedUser]
    );
    const { data: allUsers, isLoading: isUsersLoading, error: allUsersError } = useCollection<User>(usersCollectionRef);

    const invitationsCollectionRef = useMemoFirebase(
        () => (firestore && isPrivilegedUser ? collection(firestore, 'invitations') : null),
        [firestore, isPrivilegedUser]
    );
    const { data: allInvitations, isLoading: isInvitesLoading, error: invitesError } = useCollection<Invitation>(invitationsCollectionRef);

    useEffect(() => {
      if (allUsersError) console.error("Error fetching users collection:", allUsersError);
      if (invitesError) console.error("Error fetching invitations collection:", invitesError);
    }, [allUsersError, invitesError]);

    const [educatorStudents, setEducatorStudents] = useState<User[]>([]);
    const [isLoadingEducatorStudents, setIsLoadingEducatorStudents] = useState(false);

    const educatorDocRef = useMemoFirebase(
        () => (firestore && stableAuthUser?.role === 'Educator' && stableAuthUser.uid ? doc(firestore, 'users', stableAuthUser.uid) : null),
        [firestore, stableAuthUser]
    );
    const { data: educatorData, isLoading: isEducatorLoading } = useDoc<User>(educatorDocRef);

    const assignedStudentIdsJson = useMemo(() => {
        if (educatorData && 'assignedStudentIds' in educatorData && educatorData.assignedStudentIds) {
            return JSON.stringify(educatorData.assignedStudentIds.sort());
        }
        return '[]';
    }, [educatorData]);

    useEffect(() => {
        const studentIds = JSON.parse(assignedStudentIdsJson);
        if (firestore && studentIds.length > 0) {
            setIsLoadingEducatorStudents(true);
            const studentsQuery = query(collection(firestore, 'users'), where('__name__', 'in', studentIds));
            getDocs(studentsQuery).then(snapshot => {
                const students = snapshot.docs.map(d => ({ ...d.data(), id: d.id } as User));
                setEducatorStudents(students);
            }).catch(e => {
                console.error("Failed to fetch assigned students:", e);
                setEducatorStudents([]);
            }).finally(() => {
                setIsLoadingEducatorStudents(false);
            });
        } else {
            setEducatorStudents([]);
        }
    }, [assignedStudentIdsJson, firestore]);
    
    const users = useMemo(() => {
        const userMap = new Map<string, User>();
        if (isPrivilegedUser) {
            (allUsers || []).forEach(user => userMap.set(user.id, user));
            (allInvitations || []).forEach(invite => {
                if (!Array.from(userMap.values()).some(u => u.email.toLowerCase() === invite.email.toLowerCase())) {
                    userMap.set(`pending_${invite.email}`, { id: `pending_${invite.email}`, ...invite, status: 'pre-registered', avatar: '' } as User);
                }
            });
        } else if (authUser) {
            userMap.set(authUser.uid, authUser);
            if (stableAuthUser?.role === 'Educator') {
                educatorStudents.forEach(student => userMap.set(student.id, student));
            }
        }
        return Array.from(userMap.values());
    }, [allUsers, allInvitations, educatorStudents, isPrivilegedUser, stableAuthUser, authUser]);

    const isLoading = isAuthLoading || (isPrivilegedUser && (isUsersLoading || isInvitesLoading)) || isEducatorLoading || isLoadingEducatorStudents;
    const error = allUsersError || invitesError;

    const addUser = useCallback(async (invitation: Invitation) => {
        try {
            await sendInvitationEmail(invitation);
            toast({ title: 'Invitation Sent', description: `${invitation.email} has been invited to join as a ${invitation.role}.` });
        } catch (e) { toast({ variant: 'destructive', title: 'Failed to Send Invitation', description: (e as Error).message }); }
    }, [toast]);
    
    const resendInvitation = useCallback(async (invitation: Invitation) => {
        try {
            await sendInvitationEmail(invitation);
            toast({ title: 'Invitation Resent', description: `A new invitation email has been sent to ${invitation.email}.` });
        } catch (e) { toast({ variant: 'destructive', title: 'Failed to Resend Invitation', description: (e as Error).message }); }
    }, [toast]);

    const updateUser = useCallback((updatedUser: User) => {
        if (!firestore) return;
        const userRef = doc(firestore, 'users', updatedUser.id);
        setDoc(userRef, updatedUser, { merge: true }).catch(e => errorEmitter.emit('permission-error', new FirestorePermissionError({ path: userRef.path, operation: 'update', requestResourceData: updatedUser })) );
      }, [firestore]);
    
      const deleteUser = useCallback(async (userToDelete: User) => {
        if (!firestore) return;
        const batch = writeBatch(firestore);
        if (userToDelete.status === 'active') batch.delete(doc(firestore, 'users', userToDelete.id));
        batch.delete(doc(firestore, 'invitations', userToDelete.email));
        try {
            await batch.commit();
            toast({ title: 'User Deleted', description: `${userToDelete.name} has been removed from the system.` });
        } catch (e) {
            console.error("Failed to delete user:", e);
            errorEmitter.emit('permission-error', new FirestorePermissionError({ path: `/users/${userToDelete.id} and /invitations/${userToDelete.email}`, operation: 'delete' }));
        }
      }, [firestore, toast]);

    const contextValue = useMemo(() => ({
        users, isLoading, error, addUser, updateUser, deleteUser, resendInvitation
    }), [users, isLoading, error, addUser, updateUser, deleteUser, resendInvitation]);

    return (
        <UsersContext.Provider value={contextValue}>
            {children}
        </UsersContext.Provider>
    );
}

export function useUsers() {
    const context = useContext(UsersContext);
    if (!context) throw new Error('useUsers must be used within a UsersProvider');
    return context;
}
