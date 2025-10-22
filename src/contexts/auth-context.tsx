'use client';
import type { ReactNode } from 'react';
import { createContext, useContext, useState, useMemo, useEffect } from 'react';
import type { User as AppUser, UserRole, Student } from '@/app/lib/types';
import { useUser as useFirebaseUser, useFirestore, useAuth as useFirebaseAuth } from '@/firebase';
import {
  signInWithPopup,
  GoogleAuthProvider,
  User as FirebaseUser,
  signInAnonymously,
} from 'firebase/auth';
import { setDoc, doc, getDoc, Firestore } from 'firebase/firestore';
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
  'Educator': { name: 'David Smith', role: 'Educator', assignedStudentIds: ['student-1', 'student-2'] },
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

  // Special override for the super admin email
  let role = firebaseUser.email === 'judahrenshawou@gmail.com' ? 'Super Admin' : (roleOverride || 'Student');

  if (userDoc.exists()) {
    const existingData = userDoc.data() as AppUser;
    
    // If a role override is provided (for demo role-switching), update the role.
    if (roleOverride && existingData.role !== roleOverride) {
      const updatedUser: AppUser = { ...existingData, role: roleOverride };
      // Use setDoc with merge to only update the role
      await setDoc(userDocRef, { role: roleOverride }, { merge: true });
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
      // Pre-registered user found, but we won't use this flow for now to keep it simple.
      // We'll just create the user as a normal student unless it's the super admin.
       const preRegisteredData = preRegisteredDoc.data() as Partial<AppUser>;
       role = preRegisteredData.role || role; // Prioritize pre-registered role
       
       const userDataFromProfile = MOCK_USER_PROFILES[role] || MOCK_USER_PROFILES['Student'];

       finalUserData = {
            id: firebaseUser.uid,
            name: firebaseUser.displayName || preRegisteredData.name || 'New User',
            email: firebaseUser.email!,
            avatar: firebaseUser.photoURL || `https://picsum.photos/seed/${firebaseUser.uid}/100/100`,
            role: role,
            ...userDataFromProfile,
            ...preRegisteredData,
        } as AppUser;

    } else {
      // Completely new user.
      const profile = MOCK_USER_PROFILES[role];
      finalUserData = {
        id: firebaseUser.uid,
        name: firebaseUser.displayName || profile.name,
        email: firebaseUser.email!,
        avatar: firebaseUser.photoURL || `https://picsum.photos/seed/${firebaseUser.uid}/100/100`,
        role,
        ...profile,
      } as AppUser;
    }

    await setDoc(userDocRef, finalUserData, { merge: true });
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
      // If firebase auth is still loading, or we don't have our services, wait.
      if (isFirebaseUserLoading || !firestore || !auth) {
        return;
      }
      
      if (firebaseUser) {
        // If we already have an appUser and the UID matches, no need to re-sync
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
              description: "Could not load your user profile. Please try again.",
            });
            // Don't sign out, just clear the local user so they can try again
            setAppUser(null);
        } finally {
            setIsProcessingLogin(false);
        }
      } else {
        // No firebase user, so no app user.
        setAppUser(null);
      }
    };

    syncUser();
  }, [firebaseUser, isFirebaseUserLoading, firestore, auth, toast]);
  
  const login = async (role: UserRole) => {
    // This is for client-side role preview only
    const mockProfile = MOCK_USER_PROFILES[role];
    const user: AppUser = {
      id: 'mock-user',
      email: 'mock.user@example.com',
      avatar: `https://picsum.photos/seed/mock-user/100/100`,
      ...mockProfile,
    } as AppUser;

    setAppUser(user);
    // No need to touch firebase here, it's just a preview.
  };

  const signInWithGoogle = async () => {
    if (!auth || !firestore) {
      toast({
        variant: 'destructive',
        title: 'Service Not Ready',
        description: 'The authentication service is not available yet. Please wait a moment and try again.'
      });
      return;
    }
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
    } finally {
        setIsProcessingLogin(false);
    }
  };
  
  const logout = () => {
    // If the user is a mock user, just clear the state.
    if(appUser?.id === 'mock-user'){
      setAppUser(null);
      return;
    }

    // Otherwise, sign out from firebase
    if (auth) {
        auth.signOut();
    }
    setAppUser(null);
  };

  const isAuthLoading = isFirebaseUserLoading || isProcessingLogin;

  const contextValue = useMemo(() => ({
    isAuthenticated: !!appUser, // Any user, mock or real, is considered authenticated for UI purposes
    user: appUser,
    isAuthLoading,
    login,
    signInWithGoogle,
    logout,
  }), [appUser, isAuthLoading]);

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
