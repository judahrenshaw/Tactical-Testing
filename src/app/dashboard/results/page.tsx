
'use client';
import { useAuth } from '@/contexts/auth-context';
import StudentDashboard from '@/components/dashboards/student-dashboard';

// The results are now shown on the main student dashboard.
// This page now simply renders that component.
export default function ResultsPage() {
  const { user } = useAuth();
  
  // This page is primarily for students, but an admin/educator could land here.
  // We'll show the auth'd user's own dashboard if they aren't a student.
  const studentId = user?.role === 'Student' ? user.id : undefined;

  return <StudentDashboard studentId={studentId} />;
}
