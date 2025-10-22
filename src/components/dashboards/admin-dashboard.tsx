import { PageHeader } from '@/components/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

export default function AdminDashboard() {
  return (
    <div>
      <PageHeader
        title="Admin Dashboard"
        description="Oversee tests, educators, and students."
      />
       <div className="p-4 sm:p-6 lg:p-8 pt-0">
        <Card>
            <CardHeader>
                <CardTitle className="font-headline">Welcome, Admin!</CardTitle>
            </CardHeader>
            <CardContent>
                <p className="text-muted-foreground">
                    This is your administrative dashboard. Use the sidebar to manage tests and users. More summary analytics will be shown here in the future.
                </p>
            </CardContent>
        </Card>
      </div>
    </div>
  );
}
