'use client';

import { PageHeader } from '@/components/page-header';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useAuth } from '@/contexts/auth-context';
import { Skeleton } from '@/components/ui/skeleton';

export default function SettingsPage() {
  const { user, isAuthLoading } = useAuth();

  return (
    <div className="flex-1 space-y-4">
      <PageHeader
        title="Settings"
        description="Manage your account and application preferences."
      />
      <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0 grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="font-headline">My Profile Data</CardTitle>
            <CardDescription>
              This card shows the raw data for your user profile as it exists
              in the database. This is useful for debugging.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isAuthLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : user ? (
              <pre className="p-4 rounded-md bg-muted text-sm overflow-x-auto">
                {JSON.stringify(user, null, 2)}
              </pre>
            ) : (
              <p className="text-muted-foreground">
                Could not load user profile.
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="font-headline">More Settings</CardTitle>
            <CardDescription>
              This section is under construction.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              User profile settings, notification preferences, and other
              configuration options will be available here soon.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
