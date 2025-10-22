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
import { ScoreProgressChart } from '@/components/charts/score-progress-chart';
import { TimePerQuestionChart } from '@/components/charts/time-per-question-chart';
import { BookOpenCheck } from 'lucide-react';
import { useTestAttempts } from '@/hooks/use-test-attempts';
import type { ScoreProgressData, TimePerQuestionData, TestSummaryData, Student } from '@/app/lib/types';
import { useAuth } from '@/contexts/auth-context';
import { useMemo } from 'react';
import { Skeleton } from '../ui/skeleton';
import { mockUsers } from '@/app/lib/mock-data';

const MOCK_IDEAL_TIMES: Record<string, number> = {
    English: 42.0,
    Math: 60.0,
    Reading: 52.5,
    Science: 52.5,
};

function generateChartData(attempts: TestSummaryData[], userId: string) {
    const scoreProgress: ScoreProgressData = {
        studentId: userId,
        sectionsProgress: [],
    };
    const timePerQuestion: TimePerQuestionData[] = [];
    
    const sections: Record<string, { trend: { attemptId: string, at: string, scaled: number }[] }> = {};

    attempts.forEach(attempt => {
        if (!sections[attempt.sectionName]) {
            sections[attempt.sectionName] = { trend: [] };
        }
        sections[attempt.sectionName].trend.push({
            attemptId: attempt.id,
            at: attempt.completedAt,
            scaled: attempt.scaledScore,
        });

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

    for (const [sectionName, data] of Object.entries(sections)) {
        scoreProgress.sectionsProgress.push({
            section: sectionName as any,
            trend: data.trend.sort((a,b) => new Date(a.at).getTime() - new Date(b.at).getTime()),
        });
    }

    const latestTimePerQuestion = Object.values(timePerQuestion.reduce((acc, cur) => {
        if (!acc[cur.section] || new Date(cur.attemptId) > new Date(acc[cur.section].attemptId)) {
            acc[cur.section] = cur;
        }
        return acc;
    }, {} as Record<string, TimePerQuestionData>));

    return { scoreProgress, timePerQuestion: latestTimePerQuestion };
}


export default function StudentDashboard({ studentId }: { studentId?: string }) {
  const { attempts, isLoading } = useTestAttempts(studentId);
  const { user: authUser } = useAuth();
  
  const user = useMemo(() => {
    if (studentId) {
        return mockUsers.find(u => u.id === studentId) as Student | undefined;
    }
    return authUser;
  }, [studentId, authUser]);

  const { scoreProgress, timePerQuestion } = useMemo(() => {
    if (!user || attempts.length === 0) return { scoreProgress: null, timePerQuestion: [] };
    return generateChartData(attempts, user.id);
  }, [attempts, user]);
  
  const isOwnDashboard = !studentId || authUser?.id === studentId;

  if (isLoading) {
    return (
        <div className="flex flex-col">
            <PageHeader
                title={isOwnDashboard ? "Your Dashboard" : `${user?.name}'s Dashboard`}
                description="Ready for your next session? Let's get started."
                actions={ isOwnDashboard ? <Button><BookOpenCheck /> Start Practice Test</Button> : undefined }
            />
             <div className="grid gap-6 p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0 xl:grid-cols-2">
                <Card><CardHeader><Skeleton className="h-6 w-1/2"/><Skeleton className="h-4 w-1/3"/></CardHeader><CardContent><Skeleton className="h-56 w-full"/></CardContent></Card>
                <Card><CardHeader><Skeleton className="h-6 w-1/2"/><Skeleton className="h-4 w-1/3"/></CardHeader><CardContent><Skeleton className="h-56 w-full"/></CardContent></Card>
             </div>
        </div>
    )
  }

  return (
    <div className="flex flex-col">
      <PageHeader
        title={isOwnDashboard ? "Your Dashboard" : `${user?.name}'s Dashboard`}
        description={isOwnDashboard ? "Ready for your next session? Let's get started." : `Viewing analytics for ${user?.name}.`}
        actions={
          isOwnDashboard ? (
          <Button>
            <BookOpenCheck />
            Start Practice Test
          </Button>
          ) : undefined
        }
      />
      <div className="grid gap-6 p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0 xl:grid-cols-2">
        {scoreProgress && scoreProgress.sectionsProgress.length > 0 ? (
            <Card className="shadow-sm">
                <CardHeader>
                    <CardTitle className="font-headline">Score Progress</CardTitle>
                    <CardDescription>
                    Scaled scores from recent test attempts.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <ScoreProgressChart data={scoreProgress} />
                </CardContent>
            </Card>
        ) : (
            <Card className="shadow-sm flex flex-col items-center justify-center text-center p-8">
                 <CardTitle className="font-headline">No Score Data Yet</CardTitle>
                 <CardDescription className="mt-2">Complete a practice test to see score progress here.</CardDescription>
            </Card>
        )}
        {timePerQuestion.length > 0 ? (
            <Card className="shadow-sm">
                <CardHeader>
                    <CardTitle className="font-headline">
                    Average Time Per Question
                    </CardTitle>
                    <CardDescription>
                    Pacing on the latest mock exams compared to the ideal time.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <TimePerQuestionChart data={timePerQuestion} />
                </CardContent>
            </Card>
        ) : (
            <Card className="shadow-sm flex flex-col items-center justify-center text-center p-8">
                <CardTitle className="font-headline">No Pacing Data Yet</CardTitle>
                 <CardDescription className="mt-2">Complete a mock exam to see time-per-question analysis.</CardDescription>
            </Card>
        )}
      </div>
    </div>
  );
}
