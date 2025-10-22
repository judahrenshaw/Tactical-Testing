'use client';
import type { ReactNode } from 'react';
import { createContext, useContext, useState, useMemo, useEffect } from 'react';
import type { User as AppUserType, UserRole } from '@/app/lib/types';
import { useUser as useFirebaseUser, useFirestore, useAuth as useFirebaseAuth } from '@/firebase';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
} from 'firebase/auth';
import { setDoc, doc, getDoc } from 'firebase/firestore';

// This User type can be simplified or adjusted as we integrate real user profiles from Firestore
export type User = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string;
  accommodations?: {
    timeMultiplier: number;
    optionalScience: boolean;
    optionalWriting: boolean;
  };
};

export interface AuthContextType {
  isAuthenticated: boolean;
  user: User | null;
  isAuthLoading: boolean;
  login: (role: UserRole) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

const MOCK_USER_PROFILES: Record<UserRole, Omit<User, 'id' | 'email'>> = {
  'Super Admin': { name: 'Alex Johnson', role: 'Super Admin', avatarUrl: 'https://picsum.photos/seed/101/100/100' },
  'Admin': { name: 'Maria Garcia', role: 'Admin', avatarUrl: 'https://picsum.photos/seed/102/100/100' },
  'Educator': { name: 'David Smith', role: 'Educator', avatarUrl: 'https://picsum.photos/seed/103/100/100' },
  'Student': { 
      name: 'Emily White', 
      role: 'Student', 
      avatarUrl: 'https://picsum.photos/seed/104/100/100',
      accommodations: {
          timeMultiplier: 1.5,
          optionalScience: false,
          optionalWriting: true,
      },
  },
};


export function AuthProvider({ children }: { children: ReactNode }) {
  const { user: firebaseUser, isUserLoading } = useFirebaseUser();
  const auth = useFirebaseAuth();
  const firestore = useFirestore();
  const [appUser, setAppUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  useEffect(() => {
    const syncUser = async () => {
      if (firebaseUser && firestore) {
        setIsLoggingIn(true);
        const userDocRef = doc(firestore, 'users', firebaseUser.uid);
        const userDoc = await getDoc(userDocRef);

        if (userDoc.exists()) {
          const userData = userDoc.data() as User;
          // Special check to promote the specified email to Super Admin
          if (firebaseUser.email === 'judawrenshawoup@gmail.com' && userData.role !== 'Super Admin') {
            const updatedUserData = { ...userData, role: 'Super Admin' as const };
            await setDoc(userDocRef, { role: 'Super Admin' }, { merge: true });
            const roleDocRef = doc(firestore, 'roles_super_admin', firebaseUser.uid);
            await setDoc(roleDocRef, { createdAt: new Date().toISOString() });
            setAppUser(updatedUserData); // Use the updated data immediately
          } else {
            setAppUser(userData);
          }
        } else if (auth.currentUser) {
            // This case handles a new Google Sign-in where the user doc doesn't exist yet.
            const role = firebaseUser.email === 'judawrenshawoup@gmail.com' ? 'Super Admin' : 'Student';
            const newUser: User = {
                id: firebaseUser.uid,
                name: firebaseUser.displayName || 'New User',
                email: firebaseUser.email!,
                role: role,
                avatarUrl: firebaseUser.photoURL || `https://picsum.photos/seed/${firebaseUser.uid}/100/100`,
            };
            if (role === 'Student') {
                newUser.accommodations = { timeMultiplier: 1.0, optionalScience: false, optionalWriting: false };
            }
            await setDoc(userDocRef, newUser);
            if (role === 'Super Admin') {
                const roleDocRef = doc(firestore, 'roles_super_admin', firebaseUser.uid);
                await setDoc(roleDocRef, { createdAt: new Date().toISOString() });
            }
            setAppUser(newUser);
        }
        setIsLoggingIn(false);
      } else {
        setAppUser(null);
      }
    };

    syncUser();
  }, [firebaseUser, firestore, auth]);
  
  const login = async (role: UserRole) => {
    if (!auth || !firestore) return;
    
    // Always sign out first to ensure a clean login, especially for demo accounts
    if (auth.currentUser) {
      await auth.signOut();
    }
    
    setIsLoggingIn(true);

    const email = `${role.replace(/\s/g, '').toLowerCase()}@example.com`;
    const password = 'password';

    try {
        // First, try to sign in
        await signInWithEmailAndPassword(auth, email, password);
    } catch (error: any) {
        if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential') {
            // If user doesn't exist, create them
            try {
                const userCredential = await createUserWithEmailAndPassword(auth, email, password);
                const newFirebaseUser = userCredential.user;
                const mockProfile = MOCK_USER_PROFILES[role];

                // Create the user document in Firestore with the correct role immediately
                const newUser: User = {
                    id: newFirebaseUser.uid,
                    email: newFirebaseUser.email!,
                    ...mockProfile,
                };
                
                const userDocRef = doc(firestore, 'users', newFirebaseUser.uid);
                await setDoc(userDocRef, newUser);

                // Also create the role document for security rules
                if (role === 'Admin' || role === 'Super Admin') {
                    const roleCollection = role === 'Admin' ? 'roles_admin' : 'roles_super_admin';
                    const roleDocRef = doc(firestore, roleCollection, newFirebaseUser.uid);
                    await setDoc(roleDocRef, { createdAt: new Date().toISOString() });
                }
                
                // The useEffect will pick up the new user and set the app state
            } catch (creationError) {
                console.error("Failed to create user for demo login:", creationError);
                setIsLoggingIn(false);
            }
        } else {
            console.error("Sign-in error:", error);
            setIsLoggingIn(false);
        }
    }
    // No need to call setIsLoggingIn(false) here, the useEffect will handle it
  };

  const signInWithGoogle = async () => {
    if (!auth || !firestore) return;
    setIsLoggingIn(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      // The useEffect will handle syncing/creating the user data.
    } catch (error) {
      console.error("Google Sign-in Error:", error);
      setIsLoggingIn(false);
    }
  };
  
  const logout = () => {
    if (auth) {
        auth.signOut();
    }
    setAppUser(null);
  };

  const contextValue = useMemo(() => ({
    isAuthenticated: !!appUser,
    user: appUser,
    isAuthLoading: isUserLoading || isLoggingIn,
    login,
    signInWithGoogle,
    logout,
  }), [appUser, isUserLoading, isLoggingIn, auth]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
