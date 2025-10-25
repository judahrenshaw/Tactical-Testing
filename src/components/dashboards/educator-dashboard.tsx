import { PageHeader } from '@/components/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';

export default function EducatorDashboard() {
  return (
    <div>
      <PageHeader
        title="Educator Dashboard"
        description="Manage your students and track their progress."
      />
      <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
        <Card>
            <CardHeader>
                <CardTitle className="font-headline">Welcome, Educator!</CardTitle>
                <CardDescription>
                    This is your dashboard. Use the sidebar to navigate to your student roster and settings.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <p className="text-muted-foreground">
                    More widgets and analytics will be available here soon.
                </p>
            </CardContent>
        </Card>
      </div>
    </div>
  );
}
