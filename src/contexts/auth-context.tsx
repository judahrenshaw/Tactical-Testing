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
    let userDoc = await getDoc(userDocRef);
    let appUser: AppUser;
    
    // Check for a pre-registered user profile keyed by email
    const preRegisteredRef = doc(firestore, 'users', firebaseUser.email!);
    const preRegisteredDoc = await getDoc(preRegisteredRef);

    // Special override for the first Super Admin
    if (firebaseUser.email === 'judahrenshawou@gmail.com') {
      roleOverride = 'Super Admin';
    }

    if (userDoc.exists()) {
        // User document already exists, just use it.
        appUser = userDoc.data() as AppUser;
        
        // If a role override is requested (for demo purposes)
        if (roleOverride && appUser.role !== roleOverride) {
            const baseProfile = MOCK_USER_PROFILES[roleOverride];
            appUser = { ...appUser, role: roleOverride, ...baseProfile };
            await setDoc(userDocRef, appUser, { merge: true });
        }
    } else if (preRegisteredDoc.exists()) {
        // This is the first sign-in for a pre-registered user.
        // Migrate the pre-registered data to a new document keyed by the user's UID.
        const preRegisteredData = preRegisteredDoc.data() as Partial<AppUser>;
        
        const newUser: AppUser = {
            id: firebaseUser.uid,
            name: firebaseUser.displayName || preRegisteredData.name || 'New User',
            email: firebaseUser.email!,
            avatar: firebaseUser.photoURL || `https://picsum.photos/seed/${firebaseUser.uid}/100/100`,
            role: roleOverride || preRegisteredData.role || 'Student',
            // Carry over any other pre-registered properties
            ...preRegisteredData,
        } as AppUser;

        const batch = writeBatch(firestore);
        batch.set(userDocRef, newUser); // Create the new permanent document
        batch.delete(preRegisteredRef); // Delete the temporary pre-registered document
        await batch.commit();
        
        appUser = newUser;
    } else {
        // This is a brand new user who was not pre-registered.
        const role = roleOverride || 'Student'; // Default to 'Student'
        const profile = MOCK_USER_PROFILES[role];
        
        const newUser: AppUser = {
            id: firebaseUser.uid,
            name: firebaseUser.displayName || profile.name,
            email: firebaseUser.email!,
            avatar: firebaseUser.photoURL || `https://picsum.photos/seed/${firebaseUser.uid}/100/100`,
            role,
            ...profile
        } as AppUser;
        
        await setDoc(userDocRef, newUser);
        appUser = newUser;
    }
    
    return appUser;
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
      if (isFirebaseUserLoading || !firestore || !auth || isProcessingLogin) {
        return;
      }
      
      if (firebaseUser) {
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
        }
      } else {
        setAppUser(null);
      }
    };

    syncUser();
  }, [firebaseUser, isFirebaseUserLoading, firestore, auth, toast, isProcessingLogin]);
  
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
      // The useEffect listening to firebaseUser will handle the rest.
    } catch (error: any) {
        if (error.code === 'auth/popup-closed-by-user') {
             window.location.reload();
            return;
        }
      console.error("Google Sign-in Error:", error);
      toast({
        variant: "destructive",
        title: "Google Sign-in Failed",
        description: error.message || "An unknown error occurred.",
      });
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

  const isAuthLoading = isFirebaseUserLoading || (!!firebaseUser && !appUser) || isProcessingLogin;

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
