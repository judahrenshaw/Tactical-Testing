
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
import { useScaleCharts } from '@/hooks/use-scale-charts';


const MOCK_IDEAL_TIMES: Record<string, number> = {
    English: 42.0,
    Math: 60.0,
    Reading: 52.5,
    Science: 52.5,
};

function generateChartData(attempts: TestSummaryData[], isMockExam: boolean, getChartForTest: Function) {
    
    const sortedAttempts = [...attempts].sort((a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime());

    let examInstances: TestSummaryData[][] = [];

    if (isMockExam) {
        const instancesMap = new Map<string, TestSummaryData[]>();
        sortedAttempts.forEach(attempt => {
            const key = attempt.sessionId || attempt.id;
            if (!instancesMap.has(key)) {
                instancesMap.set(key, []);
            }
            instancesMap.get(key)!.push(attempt);
        });
        examInstances = Array.from(instancesMap.values());
    } else {
        // For practice, each attempt is its own "instance"
        examInstances = sortedAttempts.map(a => [a]);
    }

    const sectionScores: SectionScoresData[] = [];
    const compositeScores: CompositeScoreData[] = [];

    examInstances.forEach((instance, index) => {
        const attemptName = `Attempt ${index + 1}`;
        const sectionScoreData: SectionScoresData = { name: attemptName };
        const compositeEligibleScores: number[] = [];

        instance.forEach(sectionAttempt => {
            const scaleChart = getChartForTest(sectionAttempt.test, sectionAttempt.sectionName);
            let scaledScore = 0;
            if (scaleChart) {
                const mapping = scaleChart.scale.find((m: any) => m.raw === sectionAttempt.rawScore);
                scaledScore = mapping ? mapping.scaled : 0;
            } else {
                // If no scale chart, use raw score for display if needed, or keep 0
                // For this dashboard, we need scaled scores, so 0 is a reasonable default.
                scaledScore = sectionAttempt.scaledScore || 0;
            }

            if (['English', 'Math', 'Reading', 'Science', 'Writing'].includes(sectionAttempt.sectionName)) {
                (sectionScoreData as any)[sectionAttempt.sectionName] = scaledScore;

                if (isMockExam && ['English', 'Math', 'Reading', 'Science'].includes(sectionAttempt.sectionName)) {
                    compositeEligibleScores.push(scaledScore);
                }
            }
        });

        sectionScores.push(sectionScoreData);

        if (isMockExam && compositeEligibleScores.length >= 4) {
             const avg = compositeEligibleScores.reduce((sum, score) => sum + score, 0) / compositeEligibleScores.length;
             compositeScores.push({
                 name: attemptName,
                 composite: Math.round(avg),
             });
        }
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

    return { sectionScores, compositeScores, timePerQuestion: latestTimePerQuestion };
}

function PerformanceCharts({
    attempts,
    isMockExam,
    isOwnDashboard,
    getChartForTest
}: {
    attempts: TestSummaryData[];
    isMockExam: boolean;
    isOwnDashboard: boolean;
    getChartForTest: Function;
}) {
    const { sectionScores, compositeScores, timePerQuestion } = useMemo(() => {
        if (!attempts || attempts.length === 0) return { sectionScores: [], compositeScores: [], timePerQuestion: [] };
        return generateChartData(attempts, isMockExam, getChartForTest);
      }, [attempts, isMockExam, getChartForTest]);

    const hasChartData = sectionScores.length > 0;

    if (!hasChartData) {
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
        <div className="grid gap-6 xl:grid-cols-2">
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
    )
}


function StudentDashboardContent({ studentId }: { studentId?: string }) {
  const { attempts, isLoading: isAttemptsLoading } = useTestAttempts(studentId);
  const { user: authUser } = useAuth();
  const { users, isLoading: isUsersLoading } = useUsers();
  const { getChartForTest, isLoading: areChartsLoading } = useScaleCharts();
  
  const user = useMemo(() => {
    if (studentId) {
        return users.find(u => u.id === studentId) as Student | undefined;
    }
    return authUser as Student | null;
  }, [studentId, authUser, users]);
  
  const isOwnDashboard = !studentId || authUser?.id === studentId;
  const isLoading = isAttemptsLoading || isUsersLoading || areChartsLoading;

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
                <PerformanceCharts attempts={mockExamAttempts} isMockExam={true} isOwnDashboard={isOwnDashboard} getChartForTest={getChartForTest} />
            </TabsContent>
            <TabsContent value="practice">
                <PerformanceCharts attempts={practiceAttempts} isMockExam={false} isOwnDashboard={isOwnDashboard} getChartForTest={getChartForTest} />
            </TabsContent>
        </Tabs>
      </div>
    </>
  );
}

export default function StudentDashboard({ studentId }: { studentId?: string }) {
    return (
        <StudentDashboardContent studentId={studentId} />
    )
}

    