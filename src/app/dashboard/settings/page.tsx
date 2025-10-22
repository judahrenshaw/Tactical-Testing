import { PageHeader } from '@/components/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function SettingsPage() {
  return (
    <div className="flex-1 space-y-4">
      <PageHeader
        title="Settings"
        description="Manage your account and application preferences."
      />
      <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
        <Card>
          <CardHeader>
            <CardTitle className="font-headline">Coming Soon</CardTitle>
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
