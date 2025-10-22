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
import { useToast } from '@/hooks/use-toast';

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
  const { toast } = useToast();
  const [appUser, setAppUser] = useState<AppUser | null>(null);

  useEffect(() => {
    const syncUser = async () => {
      if (isFirebaseUserLoading || !firestore || !auth) {
        return;
      }
      
      if (firebaseUser) {
        try {
            const role = sessionStorage.getItem('demoRole') as UserRole | null;
            const userProfile = await getOrCreateUser(firestore, firebaseUser, role || undefined);
            setAppUser(userProfile);
            if (role) {
                sessionStorage.removeItem('demoRole');
            }
        } catch (error) {
            console.error("Error syncing user profile:", error);
            toast({
              variant: "destructive",
              title: "Profile Sync Failed",
              description: "Could not load your user profile.",
            });
            setAppUser(null);
            auth?.signOut();
        }
      } else {
        setAppUser(null);
      }
    };

    syncUser();
  }, [firebaseUser, isFirebaseUserLoading, firestore, auth, toast]);
  
  const login = async (role: UserRole) => {
    if (!auth || !firestore) {
      toast({
        variant: "destructive",
        title: "Authentication service not ready",
        description: "Please try again in a moment.",
      });
      return;
    }
    
    const email = `${role.replace(/\s/g, '').toLowerCase()}@example.com`;
    const password = 'password';

    try {
      // Sign out any active user to ensure a clean login, preventing role conflicts.
      if (auth.currentUser) {
        await auth.signOut();
      }

      // Store the intended role to be picked up by the useEffect hook after login.
      sessionStorage.setItem('demoRole', role);

      try {
        await signInWithEmailAndPassword(auth, email, password);
      } catch (error: any) {
        if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential') {
          await createUserWithEmailAndPassword(auth, email, password);
        } else {
          throw error;
        }
      }
    } catch (error: any) {
      console.error("Error during demo login:", error);
      toast({
        variant: "destructive",
        title: "Login Failed",
        description: error.message || "An unknown error occurred.",
      });
       // Clean up session storage on failure
       sessionStorage.removeItem('demoRole');
    }
  };


  const signInWithGoogle = async () => {
    if (!auth || !firestore) return;
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      // The useEffect listening to firebaseUser will handle the rest.
    } catch (error: any) {
        if (error.code === 'auth/popup-closed-by-user') {
            // Silently ignore, or reload as requested
             window.location.reload();
            return;
        }
      console.error("Google Sign-in Error:", error);
      toast({
        variant: "destructive",
        title: "Google Sign-in Failed",
        description: error.message || "An unknown error occurred.",
      });
    }
  };
  
  const logout = () => {
    if (auth) {
        auth.signOut();
    }
    setAppUser(null);
  };

  const isAuthLoading = isFirebaseUserLoading || (!!firebaseUser && !appUser);

  const contextValue = useMemo(() => ({
    isAuthenticated: !!appUser,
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
