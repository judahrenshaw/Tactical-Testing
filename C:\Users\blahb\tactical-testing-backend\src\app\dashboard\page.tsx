'use client';
import AdminDashboard from '@/components/dashboards/admin-dashboard';
import EducatorDashboard from '@/components/dashboards/educator-dashboard';
import StudentDashboard from '@/components/dashboards/student-dashboard';
import SuperAdminDashboard from '@/components/dashboards/super-admin-dashboard';
import { useAuth } from '@/contexts/auth-context';
import { Skeleton } from '@/components/ui/skeleton';

export default function DashboardPage() {
  const { user, isAuthLoading } = useAuth();

  if (isAuthLoading || !user) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <Skeleton className="h-10 w-1/2 mb-4" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  switch (user.role) {
    case 'Student':
      return <StudentDashboard studentId={user.id} />;
    case 'Educator':
      return <EducatorDashboard />;
    case 'Admin':
      return <AdminDashboard />;
    case 'Super Admin':
      return <SuperAdminDashboard />;
    default:
      // This is a safe fallback, but should ideally not be reached
      return (
        <div className="flex h-screen items-center justify-center">
          <p>Invalid user role. Please contact support.</p>
        </div>
      );
  }
}
