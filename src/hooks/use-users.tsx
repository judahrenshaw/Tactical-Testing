'use client';
import { createContext, useContext, useMemo, ReactNode, useEffect, useState } from 'react';
import type { User, Educator } from '@/app/lib/types';
import { useFirestore, useCollection, useMemoFirebase, useAuth } from '@/firebase';
import { collection, doc, setDoc, deleteDoc, getDocs, query, where, documentId } from 'firebase/firestore';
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
    
    const [users, setUsers] = useState<User[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);

    const usersCollectionRef = useMemoFirebase(() => {
        if (!firestore) return null;
        // Admins and Super Admins fetch everyone
        if (authUser?.role === 'Admin' || authUser?.role === 'Super Admin') {
            return collection(firestore, 'users');
        }
        // Educators do not fetch everyone here.
        return null; 
    }, [firestore, authUser?.role]);

    const { data: allUsers, isLoading: isAdminLoading, error: adminError } = useCollection<User>(usersCollectionRef);

    useEffect(() => {
        const fetchEducatorData = async () => {
            if (!firestore || !authUser || authUser.role !== 'Educator') {
                return;
            }

            setIsLoading(true);
            const educatorUser = authUser as Educator;
            const studentIds = educatorUser.assignedStudentIds;

            if (!studentIds || studentIds.length === 0) {
                setUsers([]);
                setIsLoading(false);
                return;
            }
            
            try {
                // Fetch the educator's own document
                const selfDocRef = doc(firestore, 'users', authUser.id);
                
                // Fetch assigned student documents
                const studentsQuery = query(collection(firestore, 'users'), where(documentId(), 'in', studentIds));
                
                const [studentsSnapshot] = await Promise.all([
                    getDocs(studentsQuery),
                ]);

                const studentDocs = studentsSnapshot.docs.map(d => d.data() as User);
                
                // Combine self and students
                setUsers([...studentDocs, authUser]);
                setError(null);

            } catch (e) {
                 const contextualError = new FirestorePermissionError({
                    path: `users/{assigned_student_ids}`,
                    operation: 'list',
                });
                setError(contextualError);
                errorEmitter.emit('permission-error', contextualError);
            } finally {
                setIsLoading(false);
            }
        };

        if (isAuthLoading) {
            setIsLoading(true);
            return;
        }

        if (authUser?.role === 'Admin' || authUser?.role === 'Super Admin') {
            setUsers(allUsers || []);
            setIsLoading(isAdminLoading);
            setError(adminError);
        } else if (authUser?.role === 'Educator') {
            fetchEducatorData();
        } else if (authUser?.role === 'Student') {
            // Students only need to know about themselves
            setUsers(authUser ? [authUser] : []);
            setIsLoading(false);
        } else {
            // No user or unknown role
            setUsers([]);
            setIsLoading(false);
        }

    }, [authUser, allUsers, isAdminLoading, adminError, isAuthLoading, firestore]);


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
        users,
        isLoading,
        error,
        addUser,
        updateUser,
        deleteUser,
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
