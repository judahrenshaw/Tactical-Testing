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

const MOCK_USER_PROFILES: Record<UserRole, Omit<AppUser, 'id' | 'email' | 'avatar' | 'status'>> = {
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
    let userDoc = await getDoc(userDocRef);
  
    // Special check for hardcoded super admin
    const isSuperAdminEmail = firebaseUser.email === 'judahrenshawou@gmail.com';
    let role = isSuperAdminEmail ? 'Super Admin' : (roleOverride || 'Student');
  
    if (userDoc.exists()) {
      const existingData = userDoc.data() as AppUser;
      
      let needsUpdate = false;
      const updatedData: Partial<AppUser> = {};
  
      // Force role for super admin
      if (isSuperAdminEmail && existingData.role !== 'Super Admin') {
        updatedData.role = 'Super Admin';
        needsUpdate = true;
      }
      
      // Override role for demo purposes if needed
      if (roleOverride && existingData.role !== roleOverride) {
          updatedData.role = roleOverride;
          needsUpdate = true;
      }
  
      if (needsUpdate) {
        await setDoc(userDocRef, updatedData, { merge: true });
        userDoc = await getDoc(userDocRef); // Re-fetch the document
      }
      
      return userDoc.data() as AppUser;
  
    } else {
      // User does not exist, check for a pre-registered doc
      const preRegisteredRef = doc(firestore, 'users', firebaseUser.email!);
      const preRegisteredDoc = await getDoc(preRegisteredRef);
  
      let finalUserData: AppUser;
  
      if (preRegisteredDoc.exists()) {
        // This is a pre-registered user signing in for the first time.
        const preRegisteredData = preRegisteredDoc.data() as Partial<AppUser>;
        role = isSuperAdminEmail ? 'Super Admin' : preRegisteredData.role || role;
        
        finalUserData = {
            id: firebaseUser.uid,
            name: firebaseUser.displayName || preRegisteredData.name || 'New User',
            email: firebaseUser.email!,
            avatar: firebaseUser.photoURL || `https://picsum.photos/seed/${firebaseUser.uid}/100/100`,
            role: role,
            status: 'active', // Set status to active
            ...(MOCK_USER_PROFILES[role] || MOCK_USER_PROFILES['Student']),
            ...preRegisteredData,
        } as AppUser;
  
        // Create the new user doc and delete the pre-registered one
        await setDoc(userDocRef, finalUserData);
        await deleteDoc(preRegisteredRef);
  
      } else {
        // This is a brand new user with no pre-registration.
        const profile = MOCK_USER_PROFILES[role];
        finalUserData = {
          id: firebaseUser.uid,
          name: firebaseUser.displayName || profile.name,
          email: firebaseUser.email!,
          avatar: `https://picsum.photos/seed/${firebaseUser.uid}/100/100`,
          role,
          status: 'active',
          ...profile,
        } as AppUser;
        await setDoc(userDocRef, finalUserData);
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
    // Do not sync if the current app user is a mock user
    if (appUser?.id === 'mock-user') return;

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
  }, [firebaseUser, isFirebaseUserLoading, firestore, auth, toast, appUser]);
  
  const login = async (role: UserRole) => {
    // This is for client-side role preview only
    const mockProfile = MOCK_USER_PROFILES[role];
    const user: AppUser = {
      id: 'mock-user',
      email: 'mock.user@example.com',
      avatar: `https://picsum.photos/seed/mock-user/100/100`,
      status: 'active',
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
    // If the user is a mock user or a real user, just clear the state.
    // The underlying Firebase user will be signed out if they were logged in.
    if (auth.currentUser) {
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
