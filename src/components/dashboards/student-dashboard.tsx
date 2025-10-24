'use client';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/page-header';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ScoreProgressChart, type SectionScoresData } from '@/components/charts/score-progress-chart';
import { CompositeScoreChart, type CompositeScoreData } from '@/components/charts/composite-score-chart';
import { TimePerQuestionChart } from '@/components/charts/time-per-question-chart';
import { BookOpenCheck } from 'lucide-react';
import { useTestAttempts } from '@/hooks/use-test-attempts';
import type { TimePerQuestionData, TestSummaryData, Student } from '@/app/lib/types';
import { useAuth } from '@/contexts/auth-context';
import { useMemo } from 'react';
import { Skeleton } from '../ui/skeleton';
import { useUsers } from '@/hooks/use-users';
import { useRouter } from 'next/navigation';

const MOCK_IDEAL_TIMES: Record<string, number> = {
    English: 42.0,
    Math: 60.0,
    Reading: 52.5,
    Science: 52.5,
};

function generateChartData(attempts: TestSummaryData[]) {
    const mockExamAttempts = attempts.filter(a => a.isMockExam);

    // Group sections by a unique mock exam instance.
    // We'll use the 'completedAt' timestamp. Since all sections of a mock exam
    // are saved in a batch, their timestamps will be extremely close.
    // We can group sections with timestamps within a small window (e.g., 5 seconds).
    const examInstancesMap = new Map<string, TestSummaryData[]>();
    
    // Sort attempts by date to ensure we process them in order
    const sortedAttempts = [...mockExamAttempts].sort((a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime());

    sortedAttempts.forEach(attempt => {
        let foundGroup = false;
        for (const key of examInstancesMap.keys()) {
            const groupTimestamp = new Date(key).getTime();
            const currentTimestamp = new Date(attempt.completedAt).getTime();
            // If timestamps are within 5 seconds, group them
            if (Math.abs(currentTimestamp - groupTimestamp) < 5000) {
                examInstancesMap.get(key)?.push(attempt);
                foundGroup = true;
                break;
            }
        }
        if (!foundGroup) {
            examInstancesMap.set(attempt.completedAt, [attempt]);
        }
    });

    const examInstances = Array.from(examInstancesMap.values());

    const sectionScores: SectionScoresData[] = [];
    const compositeScores: CompositeScoreData[] = [];

    examInstances.forEach((instance, index) => {
        const attemptName = `Attempt ${index + 1}`;
        const sectionScoreData: SectionScoresData = { name: attemptName };
        const compositeEligibleScores: number[] = [];

        instance.forEach(sectionAttempt => {
            if (['English', 'Math', 'Reading', 'Science', 'Writing'].includes(sectionAttempt.sectionName)) {
                (sectionScoreData as any)[sectionAttempt.sectionName] = sectionAttempt.scaledScore;

                if (['English', 'Math', 'Reading', 'Science'].includes(sectionAttempt.sectionName)) {
                    compositeEligibleScores.push(sectionAttempt.scaledScore);
                }
            }
        });

        sectionScores.push(sectionScoreData);

        if (compositeEligibleScores.length >= 4) {
             const avg = compositeEligibleScores.reduce((sum, score) => sum + score, 0) / compositeEligibleScores.length;
             compositeScores.push({
                 name: attemptName,
                 composite: Math.round(avg),
             });
        }
    });


    // --- Time Per Question Logic (remains the same) ---
    const timePerQuestion: TimePerQuestionData[] = [];
    attempts.forEach(attempt => {
        const totalQuestionsAnswered = attempt.answers.filter(a => a.selectedAnswer).length;
        if(totalQuestionsAnswered > 0) {
            const avgTime = attempt.answers.reduce((sum, a) => sum + a.timeSpent, 0) / totalQuestionsAnswered;
            timePerQuestion.push({
                section: attempt.sectionName,
                attemptId: attempt.id,
                idealSec: MOCK_IDEAL_TIMES[attempt.sectionName] || 50,
                avgSec: parseFloat(avgTime.toFixed(1)),
            });
        }
    });
     const latestTimePerQuestion = Object.values(timePerQuestion.reduce((acc, cur) => {
        const existing = acc[cur.section];
        if (!existing || new Date(cur.attemptId) > new Date(existing.attemptId)) {
            acc[cur.section] = cur;
        }
        return acc;
    }, {} as Record<string, TimePerQuestionData>));

    return { sectionScores, compositeScores, timePerQuestion: latestTimePerQuestion };
}


function StudentDashboardContent({ studentId }: { studentId?: string }) {
  const { attempts, isLoading: isAttemptsLoading } = useTestAttempts(studentId);
  const { user: authUser } = useAuth();
  const { users, isLoading: isUsersLoading } = useUsers();
  const router = useRouter();
  
  const user = useMemo(() => {
    if (studentId) {
        return users.find(u => u.id === studentId) as Student | undefined;
    }
    return authUser as Student | null;
  }, [studentId, authUser, users]);

  const { sectionScores, compositeScores, timePerQuestion } = useMemo(() => {
    if (!user || !attempts || attempts.length === 0) return { sectionScores: [], compositeScores: [], timePerQuestion: [] };
    return generateChartData(attempts);
  }, [attempts, user]);
  
  const isOwnDashboard = !studentId || authUser?.id === studentId;
  const isLoading = isAttemptsLoading || isUsersLoading;

  if (isLoading || !user) {
    return (
        <div className="flex flex-col">
            <PageHeader
                title={isOwnDashboard ? "Your Dashboard" : "Student Dashboard"}
                description="Ready for your next session? Let's get started."
            />
             <div className="grid gap-6 p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0 xl:grid-cols-2">
                <Card><CardHeader><Skeleton className="h-6 w-1/2"/><Skeleton className="h-4 w-1/3"/></CardHeader><CardContent><Skeleton className="h-56 w-full"/></CardContent></Card>
                <Card><CardHeader><Skeleton className="h-6 w-1/2"/><Skeleton className="h-4 w-1/3"/></CardHeader><CardContent><Skeleton className="h-56 w-full"/></CardContent></Card>
                <Card className="xl:col-span-2"><CardHeader><Skeleton className="h-6 w-1/2"/><Skeleton className="h-4 w-1/3"/></CardHeader><CardContent><Skeleton className="h-56 w-full"/></CardContent></Card>
             </div>
        </div>
    )
  }

  const hasChartData = sectionScores.length > 0 || compositeScores.length > 0;

  return (
    <div className="flex flex-col">
      <PageHeader
        title={isOwnDashboard ? "Your Dashboard" : `${user?.name}'s Dashboard`}
        description={isOwnDashboard ? "Ready for your next session? Let's get started." : `Viewing analytics for ${user?.name}.`}
        actions={
          isOwnDashboard ? (
          <Button onClick={() => router.push('/dashboard/practice')}>
              <BookOpenCheck />Start Practice Test
            </Button>
          ) : undefined
        }
      />
      <div className="grid gap-6 p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
        {!hasChartData ? (
             <Card className="shadow-sm flex flex-col items-center justify-center text-center p-8">
                 <CardTitle className="font-headline">No Mock Exam Data Yet</CardTitle>
                 <CardDescription className="mt-2">Complete a mock exam to see your progress charts.</CardDescription>
                 {isOwnDashboard && (
                    <Button onClick={() => router.push('/dashboard/mock-exam')} className="mt-4">
                        Take Mock Exam
                    </Button>
                 )}
            </Card>
        ): (
            <div className="grid gap-6 xl:grid-cols-2">
                <Card className="shadow-sm">
                    <CardHeader>
                        <CardTitle className="font-headline">Composite Score Trend</CardTitle>
                        <CardDescription>
                        Overall composite scores from your mock exams.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <CompositeScoreChart data={compositeScores} />
                    </CardContent>
                </Card>
                <Card className="shadow-sm">
                    <CardHeader>
                        <CardTitle className="font-headline">Section Score Progress</CardTitle>
                        <CardDescription>
                        Scaled scores (1-36) for each section across mock exams.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <ScoreProgressChart data={sectionScores} />
                    </CardContent>
                </Card>
                {timePerQuestion.length > 0 && (
                    <Card className="shadow-sm xl:col-span-2">
                        <CardHeader>
                            <CardTitle className="font-headline">
                            Average Time Per Question
                            </CardTitle>
                            <CardDescription>
                            Pacing on the latest attempts compared to the ideal time.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <TimePerQuestionChart data={timePerQuestion} />
                        </CardContent>
                    </Card>
                )}
            </div>
        )}
      </div>
    </div>
  );
}

export default function StudentDashboard({ studentId }: { studentId?: string }) {
    return (
        <StudentDashboardContent studentId={studentId} />
    )
}
