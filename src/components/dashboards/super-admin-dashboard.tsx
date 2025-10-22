import { PageHeader } from '@/components/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

export default function SuperAdminDashboard() {
  return (
    <div>
      <PageHeader
        title="Super Admin Dashboard"
        description="Full control over the Tactical Testing platform."
      />
      <div className="p-4 sm:p-6 lg:p-8 pt-0">
        <Card>
            <CardHeader>
                <CardTitle className="font-headline">Welcome, Super Admin!</CardTitle>
            </CardHeader>
            <CardContent>
                <p className="text-muted-foreground">
                    You have full access to all platform features. Use the sidebar to manage tests, all user types, and application settings.
                </p>
            </CardContent>
        </Card>
      </div>
    </div>
  );
}
