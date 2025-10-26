
'use client';
import AdminDashboard from '@/components/dashboards/admin-dashboard';
import EducatorDashboard from '@/components/dashboards/educator-dashboard';
import StudentDashboard from '@/components/dashboards/student-dashboard';
import SuperAdminDashboard from '@/components/dashboards/super-admin-dashboard';
import { useAuth } from '@/contexts/auth-context';
import { Skeleton } from '@/components/ui/skeleton';
import { useTestAttempts } from '@/hooks/use-test-attempts';

export default function DashboardPage() {
  const { user, isAuthLoading } = useAuth();
  const { attempts, isLoading: isAttemptsLoading, compositeScores, sectionScores, timePerQuestion } = useTestAttempts(user?.id);

  const isLoading = isAuthLoading || !user || isAttemptsLoading;

  if (isLoading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <Skeleton className="h-10 w-1/2 mb-4" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  switch (user.role) {
    case 'Student':
      return <StudentDashboard 
                studentId={user.id} 
                attempts={attempts} 
                isLoading={isLoading} 
                compositeScores={compositeScores}
                sectionScores={sectionScores}
                timePerQuestion={timePerQuestion}
            />;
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

    