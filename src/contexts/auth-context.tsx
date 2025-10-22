'use client';
import type { ReactNode } from 'react';
import { createContext, useContext, useState, useMemo } from 'react';
import type { Student } from '@/app/lib/types';

export type UserRole = 'Super Admin' | 'Admin' | 'Educator' | 'Student';

export type User = 
    | (Omit<Student, 'role'> & { role: 'Student' })
    | {
        id: string;
        name: string;
        email: string;
        role: 'Super Admin' | 'Admin' | 'Educator';
        avatarUrl: string;
      };

export interface AuthContextType {
  isAuthenticated: boolean;
  user: User | null;
  login: (role: UserRole) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

const MOCK_USERS: Record<UserRole, User> = {
    'Super Admin': { id: 'user-super-admin', name: 'Alex Johnson', email: 'alex.johnson@example.com', role: 'Super Admin', avatarUrl: 'https://picsum.photos/seed/101/100/100' },
    'Admin': { id: 'user-admin', name: 'Maria Garcia', email: 'maria.garcia@example.com', role: 'Admin', avatarUrl: 'https://picsum.photos/seed/102/100/100' },
    'Educator': { id: 'user-educator', name: 'David Smith', email: 'david.smith@example.com', role: 'Educator', avatarUrl: 'https://picsum.photos/seed/103/100/100' },
    'Student': { 
        id: 'user-student', 
        name: 'Emily White', 
        email: 'emily.white@example.com', 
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
  const [user, setUser] = useState<User | null>(null);

  const login = (role: UserRole) => {
    setUser(MOCK_USERS[role]);
  };
  
  const logout = () => {
    setUser(null);
  };

  const contextValue = useMemo(() => ({
    isAuthenticated: !!user,
    user,
    login,
    logout,
  }), [user]);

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
