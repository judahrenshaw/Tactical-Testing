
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
import { useTestAttempts } from '@/hooks/use-test-attempts';
import type { TestSummaryData, Student, TimePerQuestionData } from '@/app/lib/types';
import { useAuth } from '@/contexts/auth-context';
import { useMemo } from 'react';
import { Skeleton } from '../ui/skeleton';
import { useUsers } from '@/hooks/use-users';
import Link from 'next/link';
import { ScoreProgressChart, type SectionScoresData } from '../charts/score-progress-chart';
import { CompositeScoreChart, type CompositeScoreData } from '../charts/composite-score-chart';
import { TimePerQuestionChart } from '../charts/time-per-question-chart';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';


const MOCK_IDEAL_TIMES: Record<string, number> = {
    English: 42.0,
    Math: 60.0,
    Reading: 52.5,
    Science: 52.5,
};

function generateChartData(attempts: TestSummaryData[]) {
    
    const sectionScores: SectionScoresData[] = [];
    
    // Use session ID to group attempts, falling back to a combination of date and test ID
    const examSessions: Record<string, TestSummaryData[]> = {};
    attempts.filter(a => a.isMockExam).forEach(attempt => {
        const key = attempt.sessionId || `session_${new Date(attempt.completedAt).toISOString().split('T')[0]}_${attempt.test.id}`;
        if (!examSessions[key]) {
            examSessions[key] = [];
        }
        examSessions[key].push(attempt);
    });

    const sortedSessions = Object.values(examSessions).sort((a,b) => new Date(a[0].completedAt).getTime() - new Date(b[0].completedAt).getTime());

    sortedSessions.forEach((session, index) => {
        const attemptName = `Attempt ${index + 1}`;
        const sessionData: Partial<SectionScoresData> & { name: string } = { name: attemptName };

        session.forEach(attempt => {
            if (['English', 'Math', 'Reading', 'Science', 'Writing'].includes(attempt.sectionName)) {
                (sessionData as any)[attempt.sectionName] = attempt.scaledScore || 0;
            }
        });
        sectionScores.push(sessionData as SectionScoresData);
    });
   

    const timePerQuestion: TimePerQuestionData[] = [];
    attempts.forEach(attempt => {
        const totalQuestionsAnswered = attempt.answers.filter(a => a.selectedAnswer).length;
        if(totalQuestionsAnswered > 0 && MOCK_IDEAL_TIMES[attempt.sectionName]) {
             const avgTime = attempt.answers.reduce((sum, a) => sum + a.timeSpent, 0) / totalQuestionsAnswered;
            timePerQuestion.push({
                section: attempt.sectionName,
                attemptId: attempt.id,
                idealSec: MOCK_IDEAL_TIMES[attempt.sectionName],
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

    return { sectionScores, timePerQuestion: latestTimePerQuestion };
}

function PerformanceCharts({
    attempts,
    isMockExam,
    isOwnDashboard,
    compositeScores
}: {
    attempts: TestSummaryData[];
    isMockExam: boolean;
    isOwnDashboard: boolean;
    compositeScores: CompositeScoreData[];
}) {
    const { sectionScores, timePerQuestion } = useMemo(() => {
        if (!attempts || attempts.length === 0) return { sectionScores: [], timePerQuestion: [] };
        return generateChartData(attempts);
      }, [attempts]);

    const hasPracticeChartData = sectionScores.length > 0;
    const hasMockExamChartData = compositeScores.length > 0 || sectionScores.length > 0;

    if ((isMockExam && !hasMockExamChartData) || (!isMockExam && !hasPracticeChartData)) {
        return (
            <Card className="shadow-sm flex flex-col items-center justify-center text-center p-8">
                <CardTitle className="font-headline">No {isMockExam ? "Mock Exam" : "Practice"} Data Yet</CardTitle>
                <CardDescription className="mt-2">Complete a {isMockExam ? "mock exam" : "practice session"} to see your progress charts.</CardDescription>
                {isOwnDashboard && (
                    <Button asChild className="mt-4">
                        <Link href={isMockExam ? "/dashboard/mock-exam" : "/dashboard/practice"}>
                            {isMockExam ? "Take Mock Exam" : "Start Practice"}
                        </Link>
                    </Button>
                )}
            </Card>
        )
    }

    return (
        <div className="space-y-6">
            {isMockExam && compositeScores.length > 0 && (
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
            )}
            <div className="grid gap-6 xl:grid-cols-2">
                {sectionScores.length > 0 && (
                    <Card className="shadow-sm">
                        <CardHeader>
                            <CardTitle className="font-headline">Section Score Progress</CardTitle>
                            <CardDescription>
                            Scaled scores (1-36) for each section.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <ScoreProgressChart data={sectionScores} />
                        </CardContent>
                    </Card>
                )}
                {timePerQuestion.length > 0 && (
                    <Card className="shadow-sm">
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
        </div>
    )
}


function StudentDashboardContent({ studentId, attempts: initialAttempts, isLoading: initialIsLoading }: { studentId?: string, attempts: TestSummaryData[], isLoading: boolean }) {
  const { attempts: fetchedAttempts, isLoading: isAttemptsLoading } = useTestAttempts(studentId, !initialAttempts);
  const { user: authUser } = useAuth();
  const { users, isLoading: isUsersLoading } = useUsers();

  const attempts = initialAttempts || fetchedAttempts;
  
  const user = useMemo(() => {
    if (studentId) {
        return users.find(u => u.id === studentId) as Student | undefined;
    }
    return authUser as Student | null;
  }, [studentId, authUser, users]);
  
  const isOwnDashboard = !studentId || authUser?.id === studentId;
  const isLoading = initialIsLoading || isAttemptsLoading || isUsersLoading;

  const { practiceAttempts, mockExamAttempts } = useMemo(() => {
    const practice: TestSummaryData[] = [];
    const mock: TestSummaryData[] = [];
    attempts.forEach(attempt => {
      if (attempt.isMockExam) {
        mock.push(attempt);
      } else {
        practice.push(attempt);
      }
    });
    return { practiceAttempts: practice, mockExamAttempts: mock };
  }, [attempts]);

  const compositeScores = useMemo(() => {
    if (mockExamAttempts.length === 0) return [];
    
    const instancesMap: Record<string, TestSummaryData[]> = {};
    mockExamAttempts.forEach(attempt => {
        const key = attempt.sessionId || `session_${new Date(attempt.completedAt).toISOString().split('T')[0]}_${attempt.test.id}`;
        if (!instancesMap[key]) {
            instancesMap[key] = [];
        }
        instancesMap[key].push(attempt);
    });
    
    const examInstances = Object.values(instancesMap).sort((a, b) => new Date(a[0].completedAt).getTime() - new Date(b[0].completedAt).getTime());
    const compositeData: CompositeScoreData[] = [];

    examInstances.forEach((instance, index) => {
      const compositeEligibleScores: number[] = [];
      const coreSections = new Set(['English', 'Math', 'Reading', 'Science']);
      
      instance.forEach(sectionAttempt => {
        if (coreSections.has(sectionAttempt.sectionName)) {
            compositeEligibleScores.push(sectionAttempt.scaledScore || 0);
        }
      });
      if (compositeEligibleScores.length >= 4) {
        const avg = compositeEligibleScores.reduce((sum, score) => sum + score, 0) / compositeEligibleScores.length;
        compositeData.push({
            name: `Attempt ${index + 1}`,
            composite: Math.round(avg),
        });
      }
    });
    return compositeData;
  }, [mockExamAttempts]);


  if (isLoading || (!isOwnDashboard && !user)) {
    return (
        <div>
            <PageHeader
                title={isOwnDashboard ? "Your Dashboard" : "Student Dashboard"}
                description="Loading results and progress..."
            />
             <div className="grid gap-6 p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
                <Card><CardHeader><Skeleton className="h-6 w-1/2"/><Skeleton className="h-4 w-1/3"/></CardHeader><CardContent><Skeleton className="h-56 w-full"/></CardContent></Card>
             </div>
        </div>
    )
  }

  return (
    <>
      <PageHeader
        title={isOwnDashboard ? "Your Dashboard" : `${user?.name}'s Dashboard`}
        description={isOwnDashboard ? "Review your performance and track your progress." : `Viewing results for ${user?.name}.`}
      />
      <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
        <Tabs defaultValue="mock_exams">
            <TabsList className="grid w-full grid-cols-2 mb-4">
                <TabsTrigger value="mock_exams">Mock Exam Performance</TabsTrigger>
                <TabsTrigger value="practice">Practice Section Performance</TabsTrigger>
            </TabsList>
            <TabsContent value="mock_exams">
                <PerformanceCharts attempts={mockExamAttempts} isMockExam={true} isOwnDashboard={isOwnDashboard} compositeScores={compositeScores} />
            </TabsContent>
            <TabsContent value="practice">
                <PerformanceCharts attempts={practiceAttempts} isMockExam={false} isOwnDashboard={isOwnDashboard} compositeScores={[]} />
            </TabsContent>
        </Tabs>
      </div>
    </>
  );
}

export default function StudentDashboard({ studentId, attempts, isLoading }: { studentId?: string, attempts?: TestSummaryData[], isLoading?: boolean }) {
    return (
        <StudentDashboardContent studentId={studentId} attempts={attempts!} isLoading={isLoading!} />
    )
}
