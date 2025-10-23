'use client';
import type { ReactNode } from 'react';
import { createContext, useContext, useState, useMemo, useEffect } from 'react';
import type { User as AppUser, UserRole, Student } from '@/app/lib/types';
import { useUser as useFirebaseUser, useFirestore, useAuth as useFirebaseAuth } from '@/firebase';
import {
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
  signInWithGoogle: () => void;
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
const getOrCreateUser = async (firestore: Firestore, firebaseUser: FirebaseUser): Promise<AppUser> => {
    const userDocRef = doc(firestore, 'users', firebaseUser.uid);
    let userDoc = await getDoc(userDocRef);

    // If the user's document already exists, return it.
    if (userDoc.exists()) {
        const existingData = userDoc.data() as AppUser;
        return existingData;
    }

    // User document does NOT exist. We need to create it.
    // Check for a pre-registration entry using the user's email, if they have one.
    const preRegisteredRef = firebaseUser.email ? doc(firestore, 'users', firebaseUser.email) : null;
    const preRegisteredDoc = preRegisteredRef ? await getDoc(preRegisteredRef) : null;
    
    let finalUserData: AppUser;
    
    const role = (preRegisteredDoc?.data()?.role as UserRole) || 'Student';

    if (preRegisteredDoc?.exists()) {
        // This is a pre-registered user signing in for the first time.
        // We will move their data from the email-keyed doc to the UID-keyed doc.
        const preRegisteredData = preRegisteredDoc.data() as Partial<AppUser>;

        finalUserData = {
            id: firebaseUser.uid,
            name: firebaseUser.displayName || preRegisteredData.name || 'New User',
            email: firebaseUser.email!, // Email must exist for pre-registration to be found
            avatar: `https://picsum.photos/seed/${firebaseUser.uid}/100/100`,
            role: role,
            status: 'active',
            // Merge defaults for the role with the specific pre-registered data.
            ...(MOCK_USER_PROFILES[role] || MOCK_USER_PROFILES['Student']),
            ...preRegisteredData,
        } as AppUser;

        await setDoc(userDocRef, finalUserData);
        // Clean up the temporary pre-registration document that was keyed by email.
        await deleteDoc(preRegisteredRef!);

    } else {
        // This is a brand new user.
        const profile = MOCK_USER_PROFILES[role] || MOCK_USER_PROFILES['Student'];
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
            const errorMessage = (error as Error).message || "Could not load your user profile. Please try again.";
            toast({
              variant: "destructive",
              title: "Profile Sync Failed",
              description: errorMessage,
            });
            // Don't sign out, just clear the local user so they can try again
            setAppUser(null);
        } finally {
            setIsProcessingLogin(false);
        }
      } else {
        // No firebase user, so no app user, unless we're in a demo mode.
        // We check if the current app user is a demo user. If so, preserve it.
        const isDemoUser = appUser?.id.startsWith('demo-');
        if (!isDemoUser) {
            setAppUser(null);
        }
      }
    };

    syncUser();
  }, [firebaseUser, isFirebaseUserLoading, firestore, auth, toast, appUser]);
  
  const login = async (role: UserRole) => {
    setIsProcessingLogin(true);
    // Create a mock user object for demo purposes without signing in
    const mockProfile = MOCK_USER_PROFILES[role];
    const demoUser: AppUser = {
        id: `demo-${role.toLowerCase().replace(' ','-')}`,
        name: mockProfile.name,
        email: `${role.toLowerCase().replace(' ','-')}@example.com`,
        avatar: `https://picsum.photos/seed/${role}/100/100`,
        status: 'active',
        ...mockProfile
    } as AppUser;
    
    setAppUser(demoUser);
    setIsProcessingLogin(false);
  };

  const signInWithGoogle = async () => {
    if (!auth) {
        toast({
          variant: 'destructive',
          title: 'Service Not Ready',
          description: 'The authentication service is not available yet.'
        });
        return;
    }
    setIsProcessingLogin(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      // On success, the useEffect hook will handle the user profile creation/syncing.
    } catch (error: any) {
        if (error.code === 'auth/popup-blocked-by-browser' || error.code === 'auth/cancelled-popup-request') {
             toast({
                title: "Login Pop-up was blocked",
                description: "Your browser blocked the login pop-up. Please allow pop-ups for this site and try again.",
                variant: "destructive",
                duration: 5000,
            });
        } else {
            toast({
                variant: "destructive",
                title: "Google Sign-in Failed",
                description: `Error: ${error.code || 'An unknown error occurred.'}`,
                duration: 5000,
            });
        }
        console.error("Google Sign-in Error:", error);
    } finally {
      setIsProcessingLogin(false);
    }
  };
  
  const logout = () => {
    if (auth && auth.currentUser) {
        auth.signOut();
    }
    setAppUser(null);
  };

  const isAuthLoading = isFirebaseUserLoading || isProcessingLogin;

  const contextValue = useMemo(() => ({
    isAuthenticated: !!appUser,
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
