'use client';
import type { ReactNode } from 'react';
import { createContext, useContext, useState, useMemo, useEffect, useCallback } from 'react';
import type { User as AppUserType, UserRole } from '@/app/lib/types';
import { useUser as useFirebaseUser, useFirestore, useAuth as useFirebaseAuth } from '@/firebase';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  User as FirebaseUser
} from 'firebase/auth';
import { setDoc, doc, getDoc, Firestore } from 'firebase/firestore';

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

  const promoteToSuperAdmin = useCallback(async (userToPromote: FirebaseUser, db: Firestore) => {
    const userDocRef = doc(db, 'users', userToPromote.uid);
    const roleDocRef = doc(db, 'roles_super_admin', userToPromote.uid);

    await setDoc(userDocRef, { role: 'Super Admin' }, { merge: true });
    await setDoc(roleDocRef, { createdAt: new Date().toISOString() });

    // Re-fetch the document to get the updated data
    const updatedUserDoc = await getDoc(userDocRef);
    if (updatedUserDoc.exists()) {
        setAppUser(updatedUserDoc.data() as User);
    }
  }, []);

  useEffect(() => {
    const syncUser = async () => {
      if (firebaseUser && firestore) {
        setIsLoggingIn(true);
        
        // --- Special Super Admin Promotion Logic ---
        if (firebaseUser.email === 'judahrenshawoup@gmail.com') {
          const userDocRef = doc(firestore, 'users', firebaseUser.uid);
          const userDoc = await getDoc(userDocRef);
          if (userDoc.exists() && userDoc.data().role !== 'Super Admin') {
            await promoteToSuperAdmin(firebaseUser, firestore);
            setIsLoggingIn(false);
            return; // Stop further execution, promotion logic has set the user
          }
        }
        // --- End Special Logic ---

        const userDocRef = doc(firestore, 'users', firebaseUser.uid);
        const userDoc = await getDoc(userDocRef);

        if (userDoc.exists()) {
          setAppUser(userDoc.data() as User);
        } else if (auth.currentUser) {
            // This case handles a new Google Sign-in where the user doc doesn't exist yet.
            const role = firebaseUser.email === 'judahrenshawoup@gmail.com' ? 'Super Admin' : 'Student';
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
  }, [firebaseUser, firestore, auth, promoteToSuperAdmin]);
  
  const login = async (role: UserRole) => {
    if (!auth || !firestore) return;

    if (auth.currentUser) {
      await auth.signOut();
    }

    setIsLoggingIn(true);
    const email = `${role.replace(/\s/g, '').toLowerCase()}@example.com`;
    const password = 'password';

    try {
      let userCredential;
      try {
        userCredential = await signInWithEmailAndPassword(auth, email, password);
      } catch (error: any) {
        if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential') {
          userCredential = await createUserWithEmailAndPassword(auth, email, password);
        } else {
          throw error;
        }
      }

      const loggedInFirebaseUser = userCredential.user;
      const mockProfile = MOCK_USER_PROFILES[role];
      const userDocRef = doc(firestore, 'users', loggedInFirebaseUser.uid);
      
      const newUser: User = {
        id: loggedInFirebaseUser.uid,
        email: loggedInFirebaseUser.email!,
        ...mockProfile,
      };

      await setDoc(userDocRef, newUser);

      if (role === 'Admin' || role === 'Super Admin') {
        const roleCollection = role === 'Admin' ? 'roles_admin' : 'roles_super_admin';
        const roleDocRef = doc(firestore, roleCollection, loggedInFirebaseUser.uid);
        await setDoc(roleDocRef, { createdAt: new Date().toISOString() });
      }
      // The useEffect will handle setting the appUser state.
      
    } catch (error) {
      console.error("Error during demo login:", error);
      setIsLoggingIn(false);
    }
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
