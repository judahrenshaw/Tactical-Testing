'use client';

import TestSummary from '@/components/practice/test-summary';
import { useTestAttempts } from '@/hooks/use-test-attempts';
import { notFound } from 'next/navigation';
import { useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader } from '@/components/page-header';

function AttemptDetailPageContent({ attemptId }: { attemptId: string }) {
  const { attempts, isLoading } = useTestAttempts();

  const attempt = useMemo(() => {
    return attempts.find((a) => a.id === attemptId);
  }, [attempts, attemptId]);
  
  if (isLoading) {
    return (
        <div className="flex-1 space-y-4">
            <PageHeader
                title="Loading Result..."
                description="Please wait while we fetch the test attempt details."
            />
            <div className="p-4 sm:p-6 lg:p-8 pt-0">
                <Skeleton className="h-96 w-full" />
            </div>
      </div>
    );
  }

  if (!attempt) {
    notFound();
  }
  
  // The TestSummary component expects an array of attempts.
  // For a single practice section, this will be an array with one item.
  // For a mock exam, we need to find all sections completed on the same date.
  const summaryData = useMemo(() => {
    if (!attempt) return [];
    if (attempt.isMockExam) {
      const dateKey = new Date(attempt.completedAt).toISOString().split('T')[0];
      return attempts.filter(a => a.isMockExam && new Date(a.completedAt).toISOString().split('T')[0] === dateKey);
    }
    return [attempt];
  }, [attempt, attempts]);
  
  return <TestSummary data={summaryData} isMockExam={attempt.isMockExam} isReview={true} />;
}


export default function AttemptDetailPage({ params }: { params: { attemptId: string } }) {
  return <AttemptDetailPageContent attemptId={params.attemptId} />;
}
