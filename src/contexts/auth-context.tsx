'use client';
import type { ReactNode } from 'react';
import { createContext, useContext, useState, useMemo, useEffect, useCallback } from 'react';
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
const getOrCreateUser = async (firestore: Firestore, firebaseUser: FirebaseUser, roleOverride?: UserRole): Promise<AppUser> => {
    const userDocRef = doc(firestore, 'users', firebaseUser.uid);
    let userDoc = await getDoc(userDocRef);

    // If the user's document already exists, return it.
    if (userDoc.exists()) {
        const existingData = userDoc.data() as AppUser;
        // If a role override is provided (for demo users), ensure it's set
        if (roleOverride && existingData.role !== roleOverride) {
            const updatedData = { ...existingData, role: roleOverride };
            await setDoc(userDocRef, updatedData, { merge: true });
            return updatedData;
        }
        return existingData;
    }

    // User document does NOT exist. We need to create it.
    // Check for a pre-registration entry using the user's email, if they have one.
    const preRegisteredRef = firebaseUser.email ? doc(firestore, 'users', firebaseUser.email) : null;
    const preRegisteredDoc = preRegisteredRef ? await getDoc(preRegisteredRef) : null;
    
    let finalUserData: AppUser;
    
    const role = roleOverride || (preRegisteredDoc?.data()?.role as UserRole) || 'Student';

    if (preRegisteredDoc?.exists()) {
        const preRegisteredData = preRegisteredDoc.data() as Partial<AppUser>;
        finalUserData = {
            id: firebaseUser.uid,
            name: firebaseUser.displayName || preRegisteredData.name || 'New User',
            email: firebaseUser.email!,
            avatar: `https://picsum.photos/seed/${firebaseUser.uid}/100/100`,
            role: role,
            status: 'active',
            ...(MOCK_USER_PROFILES[role] || MOCK_USER_PROFILES['Student']),
            ...preRegisteredData,
        } as AppUser;

        await setDoc(userDocRef, finalUserData);
        await deleteDoc(preRegisteredRef!);

    } else {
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
        // For anonymous users, add a display name if there isn't one
        if (firebaseUser.isAnonymous && !finalUserData.name) {
            finalUserData.name = MOCK_USER_PROFILES[role]?.name || 'Demo User';
        }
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
      if (isFirebaseUserLoading || !firestore || !auth) {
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
            const errorMessage = (error as Error).message || "Could not load your user profile. Please try again.";
            toast({
              variant: "destructive",
              title: "Profile Sync Failed",
              description: errorMessage,
            });
            setAppUser(null);
        } finally {
            setIsProcessingLogin(false);
        }
      } else {
        setAppUser(null);
      }
    };

    syncUser();
  }, [firebaseUser, isFirebaseUserLoading, firestore, auth, toast, appUser]);
  
  const login = useCallback(async (role: UserRole) => {
    if (!auth || !firestore) {
        toast({ variant: 'destructive', title: 'Service not ready' });
        return;
    }
    setIsProcessingLogin(true);
    try {
        const userCredential = await signInAnonymously(auth);
        const userProfile = await getOrCreateUser(firestore, userCredential.user, role);
        setAppUser(userProfile);
    } catch(error) {
        console.error("Anonymous Sign-in Error:", error);
        toast({ variant: "destructive", title: "Demo Login Failed" });
    } finally {
        setIsProcessingLogin(false);
    }
  }, [auth, firestore, toast]);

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
        const isAnon = auth.currentUser.isAnonymous;
        // Also delete the user from firestore if they were an anonymous demo user
        if (isAnon && firestore) {
            deleteDoc(doc(firestore, 'users', auth.currentUser.uid));
        }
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
  }), [appUser, isAuthLoading, login]);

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
