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

    if (userDoc.exists()) {
        const existingData = userDoc.data() as AppUser;
        // If a role override is provided (like for demo login), and it's different, update the document.
        if (roleOverride && existingData.role !== roleOverride) {
            await setDoc(userDocRef, { role: roleOverride }, { merge: true });
            userDoc = await getDoc(userDocRef); // Re-fetch the updated document
            return userDoc.data() as AppUser;
        }
        return existingData;
    } else {
        // User does not exist in Firestore, so we create them.
        
        // Check for a pre-registration entry using the user's email, if they have one.
        const preRegisteredRef = firebaseUser.email ? doc(firestore, 'users', firebaseUser.email) : null;
        const preRegisteredDoc = preRegisteredRef ? await getDoc(preRegisteredRef) : null;
        
        let finalUserData: AppUser;
        // Determine the role: use override first, then pre-registered role, fallback to 'Student'.
        const role = roleOverride || (preRegisteredDoc?.data()?.role as UserRole) || 'Student';

        if (preRegisteredDoc?.exists()) {
            // This is a pre-registered user signing in for the first time.
            const preRegisteredData = preRegisteredDoc.data() as Partial<AppUser>;

            finalUserData = {
                id: firebaseUser.uid,
                name: firebaseUser.displayName || preRegisteredData.name || 'New User',
                email: firebaseUser.email!, // Email must exist for pre-registration to be found
                avatar: firebaseUser.photoURL || `https://picsum.photos/seed/${firebaseUser.uid}/100/100`,
                role: role,
                status: 'active',
                // Spread the default profile for the role, then the pre-registered data to merge them.
                ...(MOCK_USER_PROFILES[role] || MOCK_USER_PROFILES['Student']),
                ...preRegisteredData,
            } as AppUser;

            await setDoc(userDocRef, finalUserData);
            // Clean up the temporary pre-registration document that was keyed by email.
            await deleteDoc(preRegisteredRef!);

        } else {
            // This is a brand new user (or an anonymous/demo user).
            const profile = MOCK_USER_PROFILES[role];
            finalUserData = {
                id: firebaseUser.uid,
                name: firebaseUser.displayName || profile.name,
                email: firebaseUser.email || `${firebaseUser.uid}@example.com`,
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
    if (!auth || !firestore) {
        toast({
          variant: 'destructive',
          title: 'Service Not Ready',
          description: 'The authentication service is not available yet. Please wait a moment and try again.'
        });
        return;
    }
    setIsProcessingLogin(true);
    try {
        const { user: anonUser } = await signInAnonymously(auth);
        const userProfile = await getOrCreateUser(firestore, anonUser, role);
        setAppUser(userProfile);
    } catch (error: any) {
        console.error("Anonymous Sign-in Error:", error);
        toast({
            variant: "destructive",
            title: "Demo Sign-in Failed",
            description: error.message || "An unknown error occurred.",
        });
    } finally {
        setIsProcessingLogin(false);
    }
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
