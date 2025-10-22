'use client';
import type { ReactNode } from 'react';
import { createContext, useContext, useState, useMemo, useEffect } from 'react';
import type { Student } from '@/app/lib/types';
import { useUser, useFirestore } from '@/firebase'; 
import { initiateEmailSignIn } from '@/firebase/non-blocking-login';
import { useAuth as useFirebaseAuth } from '@/firebase';
import { setDoc, doc } from 'firebase/firestore';

export type UserRole = 'Super Admin' | 'Admin' | 'Educator' | 'Student';

// This User type can be simplified or adjusted as we integrate real user profiles from Firestore
export type User = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string;
  accommodations?: {
    timeMultiplier: number;
    optionalScience: boolean;
    optionalWriting: boolean;
  };
};

export interface AuthContextType {
  isAuthenticated: boolean;
  user: User | null;
  isAuthLoading: boolean;
  login: (role: UserRole) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

const MOCK_USER_PROFILES: Record<UserRole, Omit<User, 'id' | 'email'>> = {
  'Super Admin': { name: 'Alex Johnson', role: 'Super Admin', avatarUrl: 'https://picsum.photos/seed/101/100/100' },
  'Admin': { name: 'Maria Garcia', role: 'Admin', avatarUrl: 'https://picsum.photos/seed/102/100/100' },
  'Educator': { name: 'David Smith', role: 'Educator', avatarUrl: 'https://picsum.photos/seed/103/100/100' },
  'Student': { 
      name: 'Emily White', 
      role: 'Student', 
      avatarUrl: 'https://picsum.photos/seed/104/100/100',
      accommodations: {
          timeMultiplier: 1.5,
          optionalScience: false,
          optionalWriting: true,
      },
  },
};


export function AuthProvider({ children }: { children: ReactNode }) {
  const { user: firebaseUser, isUserLoading } = useUser();
  const auth = useFirebaseAuth();
  const firestore = useFirestore();
  const [appUser, setAppUser] = useState<User | null>(null);

  useEffect(() => {
    if (firebaseUser && firestore) {
      const emailName = firebaseUser.email?.split('@')[0] || '';
      let role: UserRole = 'Student'; // Default role

      const roleKeys = Object.keys(MOCK_USER_PROFILES) as UserRole[];
      const foundRole = roleKeys.find(r => r.replace(/\s/g, '').toLowerCase() === emailName.toLowerCase());
      
      if (foundRole) {
        role = foundRole;
      }
      
      const profile = MOCK_USER_PROFILES[role] || MOCK_USER_PROFILES['Student'];

      const userToSet: User = {
        ...profile,
        id: firebaseUser.uid,
        email: firebaseUser.email!,
      };

      setAppUser(userToSet);

      // Ensure role document exists in Firestore for admins
      if (role === 'Admin' || role === 'Super Admin') {
        const roleCollection = role === 'Admin' ? 'roles_admin' : 'roles_super_admin';
        const roleDocRef = doc(firestore, roleCollection, firebaseUser.uid);
        // Non-blocking write to create/confirm role document
        setDoc(roleDocRef, { createdAt: new Date().toISOString() });
      }

    } else {
      setAppUser(null);
    }
  }, [firebaseUser, firestore]);
  
  const login = (role: UserRole) => {
    const mockEmail = `${role.replace(/\s/g, '')}@example.com`;
    initiateEmailSignIn(auth, mockEmail, 'password');
  };
  
  const logout = () => {
    auth.signOut();
    setAppUser(null);
  };

  const contextValue = useMemo(() => ({
    isAuthenticated: !!appUser,
    user: appUser,
    isAuthLoading: isUserLoading,
    login,
    logout,
  }), [appUser, isUserLoading, auth]);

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
