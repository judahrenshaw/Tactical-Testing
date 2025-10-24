'use client';
import type { ReactNode } from 'react';
import { createContext, useContext, useState, useMemo, useEffect, useCallback } from 'react';
import type { User as AppUser, UserRole, Invitation } from '@/app/lib/types';
import { useUser as useFirebaseUser, useFirestore, useAuth as useFirebaseAuth } from '@/firebase';
import {
  signInWithPopup,
  GoogleAuthProvider,
  User as FirebaseUser,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  deleteUser as deleteFirebaseUser,
} from 'firebase/auth';
import { setDoc, doc, getDoc, Firestore, deleteDoc, writeBatch } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';

export type { UserRole };

export interface AuthContextType {
  isAuthenticated: boolean;
  user: AppUser | null;
  isAuthLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

/**
 * Fetches a user profile from Firestore or creates a new one if an invitation exists.
 */
const getOrCreateUser = async (firestore: Firestore, firebaseUser: FirebaseUser): Promise<AppUser | null> => {
    const userDocRef = doc(firestore, 'users', firebaseUser.uid);
    let userDoc = await getDoc(userDocRef);

    if (userDoc.exists()) {
        return userDoc.data() as AppUser;
    }

    // If user doc doesn't exist, check for an invitation using their email as the ID
    const invitationRef = firebaseUser.email ? doc(firestore, 'invitations', firebaseUser.email) : null;
    if (!invitationRef) return null; // Should not happen if email exists

    const invitationDoc = await getDoc(invitationRef);
    
    if (!invitationDoc.exists()) {
        // No existing user, no invitation. Access denied.
        return null; 
    }

    // Invitation exists, create the final user profile from it
    const invitationData = invitationDoc.data() as Invitation;
    const finalUserData: AppUser = {
        id: firebaseUser.uid, // Use the real UID now
        name: firebaseUser.displayName || invitationData.name || 'New User',
        email: firebaseUser.email!,
        avatar: `https://picsum.photos/seed/${firebaseUser.uid}/100/100`,
        status: 'active',
        role: invitationData.role,
        // Copy specific properties from the invitation
        ...(invitationData.role === 'Student' && { accommodations: invitationData.accommodations }),
        ...(invitationData.role === 'Educator' && { assignedStudentIds: invitationData.assignedStudentIds || [] }),
    } as AppUser;

    // Use a batch write to create the new user doc (with UID) and delete the invitation doc (with email ID)
    const batch = writeBatch(firestore);
    batch.set(userDocRef, finalUserData);
    batch.delete(invitationRef);
    await batch.commit();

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
      if (isFirebaseUserLoading || !firestore || !auth || isProcessingLogin) {
        return;
      }
      
      if (firebaseUser) {
        if(appUser && appUser.id === firebaseUser.uid) return;
        
        try {
            const userProfile = await getOrCreateUser(firestore, firebaseUser);
            if (userProfile) {
                setAppUser(userProfile);
            } else {
                // This case handles a user who authenticated but wasn't invited.
                toast({
                    variant: 'destructive',
                    title: "Access Denied",
                    description: "An invitation is required to sign up. Please contact an administrator.",
                    duration: 9000,
                });
                await auth.signOut();
                setAppUser(null);
            }
        } catch (error) {
            console.error("Error syncing user profile:", error);
            const errorMessage = (error as Error).message || "Could not load your user profile. Please try again.";
            toast({ variant: "destructive", title: "Profile Sync Failed", description: errorMessage });
            await auth.signOut();
            setAppUser(null);
        }
      } else {
        setAppUser(null);
      }
    };

    syncUser();
  }, [firebaseUser, isFirebaseUserLoading, firestore, auth, toast, appUser, isProcessingLogin]);
  
  const handleAuthAction = async (authPromise: Promise<any>) => {
    if (!auth || !firestore) {
        toast({ variant: 'destructive', title: 'Service not ready' });
        return;
    }
    setIsProcessingLogin(true);
    try {
        await authPromise;
        // The useEffect will handle the rest of the logic on successful login
    } catch (error: any) {
        let description = 'An unexpected error occurred. Please try again.';
        if (error.code) {
          switch (error.code) {
            case 'auth/user-not-found':
            case 'auth/wrong-password':
            case 'auth/invalid-credential':
              description = 'Invalid email or password.';
              break;
            case 'auth/email-already-in-use':
              description = 'An account with this email already exists. Please sign in.';
              break;
            case 'auth/weak-password':
              description = 'The password is too weak. It must be at least 6 characters long.';
              break;
             case 'auth/popup-blocked-by-browser':
             case 'auth/cancelled-popup-request':
                description = "Your browser blocked the login pop-up. Please allow pop-ups for this site and try again.";
                break;
            default:
              description = `Error: ${error.code}`;
          }
        }
        toast({ variant: 'destructive', title: 'Authentication Failed', description, duration: 6000 });
        console.error("Auth Action Error:", error);
    } finally {
        setIsProcessingLogin(false);
    }
  }

  const login = async (email: string, password: string) => {
    await handleAuthAction(signInWithEmailAndPassword(auth!, email, password));
  };

  const signUpWithEmail = async (email: string, password: string) => {
    await handleAuthAction(createUserWithEmailAndPassword(auth!, email, password));
  }
  
  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    await handleAuthAction(signInWithPopup(auth!, provider));
  };
  
  const logout = () => {
    if (auth) {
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
    signUpWithEmail,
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
