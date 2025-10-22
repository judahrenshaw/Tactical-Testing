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
import { setDoc, doc, getDoc, Firestore, deleteDoc } from 'firebase/firestore';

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
    let needsWrite = false;

    if (userDoc.exists()) {
        appUser = userDoc.data() as AppUser;
        // If a role override is provided (e.g., for demo login), update the role
        if (roleOverride && appUser.role !== roleOverride) {
            appUser.role = roleOverride;
            // Also update other role-specific fields if necessary
            const baseProfile = MOCK_USER_PROFILES[roleOverride];
            appUser = { ...appUser, ...baseProfile };
            needsWrite = true;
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
        
        appUser = newUser;
        needsWrite = true;
    }

    if (needsWrite) {
        await setDoc(userDocRef, appUser, { merge: true });
    }

    // Role management: Ensure correct role docs exist or are removed.
    const isSuperAdmin = appUser.role === 'Super Admin';
    const isAdmin = appUser.role === 'Admin';
    
    const superAdminRoleRef = doc(firestore, 'roles_super_admin', appUser.id);
    const adminRoleRef = doc(firestore, 'roles_admin', appUser.id);

    // This logic ensures the role documents are consistent with the user's role property.
    if (isSuperAdmin) {
        await setDoc(superAdminRoleRef, { uid: appUser.id }, { merge: true });
        await deleteDoc(adminRoleRef); // Not an admin if super admin
    } else if (isAdmin) {
        await setDoc(adminRoleRef, { uid: appUser.id }, { merge: true });
        await deleteDoc(superAdminRoleRef); // Not a super admin if admin
    } else {
        // If neither, ensure both are deleted for this user
        await deleteDoc(superAdminRoleRef);
        await deleteDoc(adminRoleRef);
    }


    return appUser;
};


export function AuthProvider({ children }: { children: ReactNode }) {
  const { user: firebaseUser, isUserLoading: isFirebaseUserLoading } = useFirebaseUser();
  const auth = useFirebaseAuth();
  const firestore = useFirestore();
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [isProcessingLogin, setIsProcessingLogin] = useState(false);


  useEffect(() => {
    // This effect is the single source of truth for the appUser state.
    // It runs whenever the Firebase user session changes.
    const syncUser = async () => {
      if (isFirebaseUserLoading) {
        // If Firebase is still checking its own session, we wait.
        return;
      }
      
      setIsProcessingLogin(true); // Start our own processing
      if (firebaseUser && firestore) {
        // If we have a Firebase session and a Firestore instance, get/create the profile.
        try {
            const userProfile = await getOrCreateUser(firestore, firebaseUser);
            setAppUser(userProfile);
        } catch (error) {
            console.error("Error syncing user profile:", error);
            // On failure, clear the user and sign out to prevent an inconsistent state.
            setAppUser(null);
            auth?.signOut();
        }
      } else {
        // No Firebase user session, so clear our application user state.
        setAppUser(null);
      }
      setIsProcessingLogin(false); // Finish our processing
    };

    syncUser();
  }, [firebaseUser, isFirebaseUserLoading, firestore, auth]);
  
  const login = async (role: UserRole) => {
    if (!auth || !firestore) return;
    
    setIsProcessingLogin(true);
    const email = `${role.replace(/\s/g, '').toLowerCase()}@example.com`;
    const password = 'password';

    try {
      if (auth.currentUser && auth.currentUser.email !== email) {
        await auth.signOut();
      }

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
      
       const userProfile = await getOrCreateUser(firestore, userCredential.user, role);
       setAppUser(userProfile);

    } catch (error) {
      console.error("Error during demo login:", error);
    } finally {
      // The main useEffect will set this to false after profile sync
    }
  };


  const signInWithGoogle = async () => {
    if (!auth || !firestore) return;
    setIsProcessingLogin(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      // The useEffect listening to firebaseUser will handle the rest.
    } catch (error: any) {
        if (error.code === 'auth/popup-closed-by-user') {
            window.location.reload();
            return;
        }
      console.error("Google Sign-in Error:", error);
      setIsProcessingLogin(false);
    }
  };
  
  const logout = () => {
    if (auth) {
        auth.signOut();
    }
    setAppUser(null);
  };

  // The overall auth loading state is true if Firebase is loading OR we are processing the login/profile fetch.
  const isAuthLoading = isFirebaseUserLoading || isProcessingLogin;

  const contextValue = useMemo(() => ({
    isAuthenticated: !!appUser && !isAuthLoading, // isAuthenticated is only true when loading is fully complete
    user: appUser,
    isAuthLoading,
    login,
    signInWithGoogle,
    logout,
  }), [appUser, isAuthLoading, auth]);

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
