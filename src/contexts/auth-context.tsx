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
        return userDoc.data() as AppUser;
    }

    // New user, create a default profile
    const role = roleOverride || 'Student'; // Default to student unless overridden (for demo)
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
    if (role === 'Super Admin' || role === 'Admin') {
        const roleCollection = role === 'Super Admin' ? 'roles_super_admin' : 'roles_admin';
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

    if (auth.currentUser) {
      await auth.signOut();
    }

    setIsProcessingLogin(true);
    const email = `${role.replace(/\s/g, '').toLowerCase()}@example.com`;
    const password = 'password';

    try {
      let userCredential;
      try {
        userCredential = await signInWithEmailAndPassword(auth, email, password);
      } catch (error: any) {
        if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential') {
          userCredential = await createUserWithEmailAndPassword(auth, email, password);
          // When creating a new demo user, we pass the role override
          await getOrCreateUser(firestore, userCredential.user, role);
        } else {
          throw error;
        }
      }
      // For existing users, the useEffect will handle syncing the profile.
      
    } catch (error) {
      console.error("Error during demo login:", error);
    } finally {
        setIsProcessingLogin(false);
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
