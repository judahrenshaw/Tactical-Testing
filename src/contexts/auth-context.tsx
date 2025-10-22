'use client';
import type { ReactNode } from 'react';
import { createContext, useContext, useState, useMemo, useEffect } from 'react';
import type { User as AppUser, UserRole } from '@/app/lib/types';
import { useUser as useFirebaseUser, useFirestore, useAuth as useFirebaseAuth } from '@/firebase';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  User as FirebaseUser,
} from 'firebase/auth';
import { setDoc, doc, getDoc, Firestore } from 'firebase/firestore';

// This User type can be simplified or adjusted as we integrate real user profiles from Firestore
export type { UserRole };

export interface AuthContextType {
  isAuthenticated: boolean;
  user: AppUser | null;
  isAuthLoading: boolean;
  login: (role: UserRole) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

const MOCK_USER_PROFILES: Record<UserRole, Omit<AppUser, 'id' | 'email' | 'avatar'>> = {
  'Super Admin': { name: 'Alex Johnson', role: 'Super Admin' },
  'Admin': { name: 'Maria Garcia', role: 'Admin' },
  'Educator': { name: 'David Smith', role: 'Educator', assignedStudentIds: [] },
  'Student': { 
      name: 'Emily White', 
      role: 'Student', 
      accommodations: {
          timeMultiplier: 1.5,
          optionalScience: false,
          optionalWriting: true,
      },
  },
};


/**
 * Fetches a user profile from Firestore or creates a new one if it doesn't exist.
 * This is the single source of truth for user profile creation.
 */
const getOrCreateUser = async (firestore: Firestore, firebaseUser: FirebaseUser, roleOverride?: UserRole): Promise<AppUser> => {
    const userDocRef = doc(firestore, 'users', firebaseUser.uid);
    const userDoc = await getDoc(userDocRef);

    if (userDoc.exists()) {
        const existingUser = userDoc.data() as AppUser;
        // This is a special case for the demo to ensure the hardcoded super admin always has the role.
        if (firebaseUser.email === 'judahrenshawoup@gmail.com' && existingUser.role !== 'Super Admin') {
            existingUser.role = 'Super Admin';
            const roleCollection = 'roles_super_admin';
            const roleDocRef = doc(firestore, roleCollection, firebaseUser.uid);
            await setDoc(roleDocRef, { createdAt: new Date().toISOString() });
            await setDoc(userDocRef, existingUser, { merge: true });
        }
        return existingUser;
    }

    // New user, create a default profile
    const role = roleOverride || (firebaseUser.email === 'judahrenshawoup@gmail.com' ? 'Super Admin' : 'Student');
    const profile = MOCK_USER_PROFILES[role];
    
    const newUser = {
        ...profile,
        id: firebaseUser.uid,
        name: firebaseUser.displayName || profile.name,
        email: firebaseUser.email!,
        avatar: firebaseUser.photoURL || `https://picsum.photos/seed/${firebaseUser.uid}/100/100`,
    } as AppUser;

    await setDoc(userDocRef, newUser);

    // Set role claim documents for new admins
    if (newUser.role === 'Super Admin' || newUser.role === 'Admin') {
        const roleCollection = newUser.role === 'Super Admin' ? 'roles_super_admin' : 'roles_admin';
        const roleDocRef = doc(firestore, roleCollection, firebaseUser.uid);
        await setDoc(roleDocRef, { createdAt: new Date().toISOString() });
    }

    return newUser;
};


export function AuthProvider({ children }: { children: ReactNode }) {
  const { user: firebaseUser, isUserLoading } = useFirebaseUser();
  const auth = useFirebaseAuth();
  const firestore = useFirestore();
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [isProcessingLogin, setIsProcessingLogin] = useState(false);


  useEffect(() => {
    const syncUser = async () => {
      if (firebaseUser && firestore) {
        setIsProcessingLogin(true);
        const userProfile = await getOrCreateUser(firestore, firebaseUser);
        setAppUser(userProfile);
        setIsProcessingLogin(false);
      } else {
        setAppUser(null);
      }
    };

    if (!isUserLoading) {
        syncUser();
    }
  }, [firebaseUser, isUserLoading, firestore]);
  
  const login = async (role: UserRole) => {
    if (!auth || !firestore) return;

    // This logic is specifically for the demo login buttons.
    // It creates or signs in a pre-defined user for each role.
    
    // Sign out any existing user to ensure a clean login
    if (auth.currentUser) {
      // Check if we're trying to log in as the same demo user. If so, do nothing.
      const currentEmail = auth.currentUser.email;
      const targetEmail = `${role.replace(/\s/g, '').toLowerCase()}@example.com`;
      if (currentEmail === targetEmail) {
        // Already logged in as this demo user, just sync profile
        const userProfile = await getOrCreateUser(firestore, auth.currentUser, role);
        setAppUser(userProfile);
        return;
      }
      await auth.signOut();
    }

    setIsProcessingLogin(true);
    const email = `${role.replace(/\s/g, '').toLowerCase()}@example.com`;
    const password = 'password';

    try {
      let userCredential;
      try {
        // Try to sign in first
        userCredential = await signInWithEmailAndPassword(auth, email, password);
      } catch (error: any) {
        // If the user doesn't exist, create it
        if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential') {
          userCredential = await createUserWithEmailAndPassword(auth, email, password);
          // Pass the role override during creation
          await getOrCreateUser(firestore, userCredential.user, role);
        } else {
          // Rethrow other errors
          throw error;
        }
      }
      // The useEffect will handle syncing the user profile after the auth state changes
    } catch (error) {
      console.error("Error during demo login:", error);
    } finally {
      // The isProcessingLogin will be set to false by the main useEffect
    }
  };


  const signInWithGoogle = async () => {
    if (!auth || !firestore) return;
    setIsProcessingLogin(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      // The useEffect will handle syncing/creating the user data.
    } catch (error) {
      console.error("Google Sign-in Error:", error);
    } finally {
      setIsProcessingLogin(false);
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
    isAuthLoading: isUserLoading || isProcessingLogin,
    login,
    signInWithGoogle,
    logout,
  }), [appUser, isUserLoading, isProcessingLogin, auth]);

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
