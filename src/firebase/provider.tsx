
'use client';

import { ReactNode } from 'react';
import { AuthProvider } from '@/contexts/auth-context';
import { UIProvider } from '@/contexts/ui-context';
import { AuthListener } from './AuthListener';

export const FirebaseProvider = ({ children }: { children: ReactNode }) => {
  return (
    <UIProvider>
      <AuthProvider>
        <AuthListener>{children}</AuthListener>
      </AuthProvider>
    </UIProvider>
  );
};
