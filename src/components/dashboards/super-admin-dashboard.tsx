import { PageHeader } from '@/components/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';

export default function SuperAdminDashboard() {
  return (
    <div>
      <PageHeader
        title="Super Admin Dashboard"
        description="Full control over the Tactical Testing platform."
      />
      <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
        <Card>
            <CardHeader>
                <CardTitle className="font-headline">Welcome, Super Admin!</CardTitle>
                <CardDescription>
                    You have full access to all platform features. Use the sidebar to manage tests, all user types, and application settings.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <p className="text-muted-foreground">
                    This space will soon feature high-level platform analytics.
                </p>
            </CardContent>
        </Card>
      </div>
    </div>
  );
}
