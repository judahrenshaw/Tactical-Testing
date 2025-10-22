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

    let appUser: AppUser;

    if (userDoc.exists()) {
        appUser = userDoc.data() as AppUser;
        // If a role override is provided (e.g., for demo login), update the role
        if (roleOverride && appUser.role !== roleOverride) {
            appUser.role = roleOverride;
            // Also update other role-specific fields if necessary
            const baseProfile = MOCK_USER_PROFILES[roleOverride];
            appUser = { ...appUser, ...baseProfile };
            await setDoc(userDocRef, appUser, { merge: true });
        }
    } else {
        // New user, create a default profile
        const role = roleOverride || 'Student';
        const profile = MOCK_USER_PROFILES[role];
        
        const newUser = {
            ...profile,
            id: firebaseUser.uid,
            name: firebaseUser.displayName || profile.name,
            email: firebaseUser.email!,
            avatar: firebaseUser.photoURL || `https://picsum.photos/seed/${firebaseUser.uid}/100/100`,
        } as AppUser;

        await setDoc(userDocRef, newUser);
        appUser = newUser;
    }

    // Ensure role documents exist for admins on every login
    if (appUser.role === 'Super Admin' || appUser.role === 'Admin') {
        const roleCollection = appUser.role === 'Super Admin' ? 'roles_super_admin' : 'roles_admin';
        const roleDocRef = doc(firestore, roleCollection, appUser.id);
        // Using setDoc with merge is idempotent and safe to run every time.
        await setDoc(roleDocRef, { createdAt: new Date().toISOString() }, { merge: true });
    }

    return appUser;
};


export function AuthProvider({ children }: { children: ReactNode }) {
  const { user: firebaseUser, isUserLoading } = useFirebaseUser();
  const auth = useFirebaseAuth();
  const firestore = useFirestore();
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [isProcessingLogin, setIsProcessingLogin] = useState(false);


  useEffect(() => {
    const syncUser = async () => {
      // This is the critical guard: only proceed if we have a definite Firebase user and a Firestore instance.
      if (firebaseUser && firestore && !isUserLoading && !isProcessingLogin) {
        setIsProcessingLogin(true);
        try {
            const userProfile = await getOrCreateUser(firestore, firebaseUser);
            setAppUser(userProfile);
        } catch (error) {
            console.error("Error syncing user profile:", error);
            // Optional: Sign out the user if profile sync fails to prevent being in a broken state
            // auth?.signOut(); 
            setAppUser(null);
        } finally {
            setIsProcessingLogin(false);
        }
      } else if (!isUserLoading && !firebaseUser) { // Only clear the app user if Firebase has confirmed there's no user
        setAppUser(null);
      }
    };

    syncUser();
  }, [firebaseUser, isUserLoading, firestore, isProcessingLogin]);
  
  const login = async (role: UserRole) => {
    if (!auth || !firestore) return;
    
    setIsProcessingLogin(true);
    const email = `${role.replace(/\s/g, '').toLowerCase()}@example.com`;
    const password = 'password';

    try {
      // Sign out any existing user to ensure a clean login, unless it's the same user.
      if (auth.currentUser && auth.currentUser.email !== email) {
        await auth.signOut();
      }

      let userCredential;
      try {
        // Try to sign in first. This will throw if the user doesn't exist.
        userCredential = await signInWithEmailAndPassword(auth, email, password);
      } catch (error: any) {
        // If the user doesn't exist, create it
        if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential') {
          userCredential = await createUserWithEmailAndPassword(auth, email, password);
        } else {
          // Rethrow other sign-in errors
          throw error;
        }
      }
      
      // After successful sign-in or creation, the useEffect hook will handle syncing the user profile
      // with the correct role because onAuthStateChanged will fire. We can pass the role override
      // to ensure the profile is correct.
       const userProfile = await getOrCreateUser(firestore, userCredential.user, role);
       setAppUser(userProfile);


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
      // The useEffect listening to onAuthStateChanged will handle syncing/creating the user data.
    } catch (error: any) {
        if (error.code === 'auth/popup-closed-by-user') {
            // The user closed the popup, so we can just reload or do nothing.
            window.location.reload();
            return;
        }
      console.error("Google Sign-in Error:", error);
      setIsProcessingLogin(false); // Ensure loading state is turned off on error
    }
    // isProcessingLogin will be set to false by the main useEffect upon successful login.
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
