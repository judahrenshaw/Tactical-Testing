'use client';
import type { ReactNode } from 'react';
import { createContext, useContext, useState, useMemo, useEffect } from 'react';
import type { User as AppUser, UserRole } from '@/app/lib/types';
import { useUser as useFirebaseUser, useFirestore, useAuth as useFirebaseAuth } from '@/firebase';
import {
  signInWithPopup,
  GoogleAuthProvider,
  User as FirebaseUser,
} from 'firebase/auth';
import { setDoc, doc, getDoc, Firestore, writeBatch } from 'firebase/firestore';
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

  let role = roleOverride || 'Student';
  if (firebaseUser.email === 'judahrenshawou@gmail.com') {
    role = 'Super Admin';
  }
  
  if (userDoc.exists()) {
    const existingData = userDoc.data() as AppUser;
    
    // If a role override is provided (for demo role-switching), update the role.
    if (roleOverride && existingData.role !== roleOverride) {
      const updatedUser: AppUser = { ...existingData, role: roleOverride };
      await setDoc(userDocRef, updatedUser, { merge: true });
      return updatedUser;
    }
    // Otherwise, just return the existing data.
    return existingData;
  } else {
    // This is a brand new user or a pre-registered user signing in for the first time.
    // Check for a pre-registered document keyed by email.
    const preRegisteredRef = doc(firestore, 'users', firebaseUser.email!);
    const preRegisteredDoc = await getDoc(preRegisteredRef);

    let finalUserData: AppUser;

    if (preRegisteredDoc.exists()) {
      // Pre-registered user found.
      const preRegisteredData = preRegisteredDoc.data() as Partial<AppUser>;
      finalUserData = {
        id: firebaseUser.uid,
        name: firebaseUser.displayName || preRegisteredData.name || 'New User',
        email: firebaseUser.email!,
        avatar: firebaseUser.photoURL || `https://picsum.photos/seed/${firebaseUser.uid}/100/100`,
        // Use the pre-registered role as the primary role.
        role: role,
        ...preRegisteredData,
      } as AppUser;

      // Use a batch write to create the new doc and delete the old one.
      const batch = writeBatch(firestore);
      batch.set(userDocRef, finalUserData);
      batch.delete(preRegisteredRef);
      await batch.commit();

    } else {
      // Completely new user.
      const profile = MOCK_USER_PROFILES[role];
      finalUserData = {
        id: firebaseUser.uid,
        name: firebaseUser.displayName || profile.name,
        email: firebaseUser.email!,
        avatar: firebaseUser.photoURL || `https://picsum.photos/seed/${firebaseUser.uid}/100/100`,
        role,
        ...profile
      } as AppUser;
      await setDoc(userDocRef, finalUserData, { merge: true });
    }
    
    return finalUserData;
  }
};


export function AuthProvider({ children }: { children: ReactNode }) {
  const { user: firebaseUser, isUserLoading: isFirebaseUserLoading } = useFirebaseUser();
  const auth = useFirebaseAuth();
  const firestore = useFirestore();
  const { toast } = useToast();
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [isProcessingLogin, setIsProcessingLogin] = useState(false);

  useEffect(() => {
    const syncUser = async () => {
      if (isFirebaseUserLoading || !firestore || !auth ) {
        return;
      }
      
      if (firebaseUser) {
        if(appUser && appUser.id === firebaseUser.uid) return;
        setIsProcessingLogin(true);
        try {
            const userProfile = await getOrCreateUser(firestore, firebaseUser);
            setAppUser(userProfile);
        } catch (error) {
            console.error("Error syncing user profile:", error);
            toast({
              variant: "destructive",
              title: "Profile Sync Failed",
              description: "Could not load your user profile.",
            });
            setAppUser(null);
            auth?.signOut();
        } finally {
            setIsProcessingLogin(false);
        }
      } else {
        setAppUser(null);
      }
    };

    syncUser();
  }, [firebaseUser, isFirebaseUserLoading, firestore, auth, toast, appUser]);
  
  const login = async (role: UserRole) => {
    if (!auth || !firestore || !firebaseUser) {
      toast({
        variant: "destructive",
        title: "Not Logged In",
        description: "Please sign in with Google first to select a demo role.",
      });
      return;
    }
    
    setIsProcessingLogin(true);
    try {
        await getOrCreateUser(firestore, firebaseUser, role);
        // Force a reload to ensure all contexts and hooks get the new user role.
        window.location.reload();
    } catch (error: any) {
        console.error("Error during role change:", error);
        toast({
          variant: "destructive",
          title: "Role Change Failed",
          description: error.message || "An unknown error occurred.",
        });
    } finally {
        setIsProcessingLogin(false);
    }
  };


  const signInWithGoogle = async () => {
    if (!auth || !firestore) return;
    const provider = new GoogleAuthProvider();
    setIsProcessingLogin(true);
    try {
      await signInWithPopup(auth, provider);
      // The useEffect listening to firebaseUser will handle profile creation/syncing.
    } catch (error: any) {
        console.error("Google Sign-in Error:", error);
        if (error.code !== 'auth/popup-closed-by-user') {
             toast({
                variant: "destructive",
                title: "Google Sign-in Failed",
                description: error.message || "An unknown error occurred.",
            });
        }
        setIsProcessingLogin(false);
    }
    // isProcessingLogin will be set to false in the useEffect
  };
  
  const logout = () => {
    if (auth) {
        auth.signOut();
    }
    setAppUser(null);
  };

  const isAuthLoading = isFirebaseUserLoading || isProcessingLogin;

  const contextValue = useMemo(() => ({
    isAuthenticated: !!appUser && !isAuthLoading,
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

    