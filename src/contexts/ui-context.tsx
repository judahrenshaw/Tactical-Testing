
'use client';
import { useToast } from '@/components/ui/use-toast';
import { createContext, ReactNode, useContext } from 'react';

export interface UIContextType {
  toast: ({ ...props }: {
    title?: string;
    description?: string;
    variant?: 'default' | 'destructive';
  }) => void;
}

export const UIContext = createContext<UIContextType | null>(null);

export const useUI = () => {
  const context = useContext(UIContext);
  if (context === null) {
    throw new Error('useUI must be used within a UIProvider');
  }
  return context;
};

export const UIProvider = ({ children }: { children: ReactNode }) => {
  const { toast } = useToast();
  return <UIContext.Provider value={{ toast }}>{children}</UIContext.Provider>;
};
