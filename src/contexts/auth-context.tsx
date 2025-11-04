'use client';

import {
  ReactNode,
  createContext,
  useContext,
  useState,
  useCallback,
} from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  signInWithPopup,
  GoogleAuthProvider,
} from 'firebase/auth';
import { AuthContextType, UserRole, User } from '@/lib/types';
import { useUI } from '@/contexts/ui-context';
import { auth } from '@/firebase/config';

export const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [isReady, setIsReady] = useState(false);
  const { toast } = useUI();

  const handleAuthAction = useCallback(
    async (authAction: () => Promise<any>, errorTitle: string) => {
      console.log('AuthContext: handleAuthAction started');
      try {
        const result = await authAction();
        console.log('AuthContext: handleAuthAction success', result);
        return result;
      } catch (error: any) {
        const errorCode = error.code || 'unknown';
        console.error('AuthContext: handleAuthAction error', { error, errorCode, errorTitle });
        toast({
          variant: 'destructive',
          title: errorTitle,
          description: `Error: ${errorCode}`,
        });
        return null;
      }
    },
    [toast]
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      return await handleAuthAction(
        () => signInWithEmailAndPassword(auth, email, password),
        'Sign-In Failed'
      );
    },
    [handleAuthAction]
  );

  const signInWithGoogle = useCallback(async () => {
    console.log('AuthContext: signInWithGoogle called');
    const provider = new GoogleAuthProvider();
    return await handleAuthAction(
      () => signInWithPopup(auth, provider),
      'Google Sign-In Failed'
    );
  }, [handleAuthAction]);

  const signUp = useCallback(
    async (email: string, password: string) => {
      await handleAuthAction(async () => {
        await createUserWithEmailAndPassword(auth, email, password);
        toast({
          title: 'Success',
          description: 'Your account has been successfully created.',
        });
      }, 'Registration Failed');
    },
    [handleAuthAction, toast]
  );

  const signOut = useCallback(async () => {
    await handleAuthAction(() => firebaseSignOut(auth), 'Sign-Out Failed');
    toast({
      title: 'Success',
      description: 'You have been successfully signed out.',
    });
  }, [handleAuthAction, toast]);

  const value = {
    user,
    role,
    loading,
    isReady,
    setUser,
    setRole,
    setLoading,
    setIsReady,
    signIn,
    signUp,
    signOut,
    signInWithGoogle,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
