
'use client';

import StudentDashboard from '@/components/dashboards/student-dashboard';
import { useAuth } from '@/contexts/auth-context';
import type { Student, Educator } from '@/app/lib/types';
import { useMemo } from 'react';
import { PageHeader } from '@/components/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { notFound } from 'next/navigation';
import { useUsers } from '@/hooks/use-users';
import { useTestAttempts } from '@/hooks/use-test-attempts';

function StudentDetailPageContent({ params }: { params: { studentId: string } }) {
  const { user: authUser } = useAuth();
  const { users, isLoading: isUsersLoading } = useUsers();
  const { attempts, isLoading: isAttemptsLoading, compositeScores, sectionScores, timePerQuestion } = useTestAttempts(params.studentId);

  const student = useMemo(() => {
    return users.find(u => u.id === params.studentId) as Student | undefined;
  }, [params.studentId, users]);

  const hasAccess = useMemo(() => {
    if (!authUser || !student) return false;
    if (authUser.role === 'Super Admin' || authUser.role === 'Admin') return true;
    if (authUser.role === 'Educator') {
      const educator = authUser as Educator;
      return educator.assignedStudentIds?.includes(student.id) ?? false;
    }
    return false;
  }, [authUser, student]);

  const isLoading = isUsersLoading || isAttemptsLoading;

  if (isLoading) {
    return (
        <div className="flex-1 space-y-4">
            <PageHeader
                title="Loading Student..."
                description="Please wait while we fetch the student's records."
            />
        </div>
    )
  }

  if (!student) {
    notFound();
  }
  
  if (!hasAccess) {
    return (
        <div className="flex-1 space-y-4">
            <PageHeader
                title="Access Denied"
                description="You do not have permission to view this student's records."
            />
             <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
                <Card>
                    <CardHeader><CardTitle>Permission Error</CardTitle></CardHeader>
                    <CardContent>
                        <p>You can only view dashboards for students who have been assigned to you. Please contact an administrator if you believe this is an error.</p>
                    </CardContent>
                </Card>
            </div>
        </div>
    )
  }

  return <StudentDashboard 
            studentId={student.id} 
            attempts={attempts} 
            isLoading={isLoading}
            compositeScores={compositeScores}
            sectionScores={sectionScores}
            timePerQuestion={timePerQuestion}
        />;
}

export default function StudentDetailPage({ params }: { params: { studentId: string } }) {
    return (
      <StudentDetailPageContent params={params} />
    )
}

    