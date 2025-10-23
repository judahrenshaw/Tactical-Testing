'use client';

import { AppSidebar } from '@/components/app-sidebar';
import {
  SidebarProvider,
  Sidebar,
  SidebarInset,
} from '@/components/ui/sidebar';
import { useAuth } from '@/contexts/auth-context';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { TestsProvider } from '@/contexts/tests-context';
import { UsersProvider } from '@/hooks/use-users';
import { ScaleChartsProvider } from '@/contexts/scale-charts-context';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isAuthenticated, isAuthLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // Only redirect when loading is complete and user is not authenticated.
    if (!isAuthLoading && !isAuthenticated) {
      router.replace('/');
    }
  }, [isAuthenticated, isAuthLoading, router]);

  // While auth is loading, or if the user is not authenticated (and about to be redirected),
  // show a loading skeleton. This prevents a flash of the dashboard.
  if (isAuthLoading || !isAuthenticated) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <div className="w-full max-w-md space-y-4 p-4">
            <Skeleton className="h-12 w-1/2" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-10 w-full mt-4" />
        </div>
      </div>
    );
  }

  return (
    <UsersProvider>
      <TestsProvider>
        <ScaleChartsProvider>
          <SidebarProvider>
            <div className="flex min-h-screen">
              <Sidebar>
                <AppSidebar />
              </Sidebar>
              <SidebarInset>
                <main className="flex-1">
                  {children}
                </main>
              </SidebarInset>
            </div>
          </SidebarProvider>
        </ScaleChartsProvider>
      </TestsProvider>
    </UsersProvider>
  );
}
