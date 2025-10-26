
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


function PerformanceCharts({
    isMockExam,
    isOwnDashboard,
    compositeScores,
    sectionScores,
    timePerQuestion
}: {
    isMockExam: boolean;
    isOwnDashboard: boolean;
    compositeScores: CompositeScoreData[];
    sectionScores: SectionScoresData[];
    timePerQuestion: TimePerQuestionData[];
}) {

    const hasPracticeChartData = sectionScores.length > 0;
    const hasMockExamChartData = compositeScores.length > 0 || sectionScores.length > 0;
    const hasData = isMockExam ? hasMockExamChartData : hasPracticeChartData;

    if (!hasData) {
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


function StudentDashboardContent({ 
    studentId, 
    attempts, 
    isLoading,
    compositeScores,
    sectionScores,
    timePerQuestion
}: { 
    studentId?: string, 
    attempts: TestSummaryData[], 
    isLoading: boolean,
    compositeScores: CompositeScoreData[],
    sectionScores: SectionScoresData[],
    timePerQuestion: TimePerQuestionData[]
}) {
  const { user: authUser } = useAuth();
  const { users, isLoading: isUsersLoading } = useUsers();

  const user = useMemo(() => {
    if (studentId) {
        return users.find(u => u.id === studentId) as Student | undefined;
    }
    return authUser as Student | null;
  }, [studentId, authUser, users]);
  
  const isOwnDashboard = !studentId || authUser?.id === studentId;
  const combinedIsLoading = isLoading || isUsersLoading;

  if (combinedIsLoading || (!isOwnDashboard && !user)) {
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
                <PerformanceCharts 
                    attempts={mockExamAttempts} 
                    isMockExam={true} 
                    isOwnDashboard={isOwnDashboard} 
                    compositeScores={compositeScores}
                    sectionScores={sectionScores}
                    timePerQuestion={timePerQuestion}
                />
            </TabsContent>
            <TabsContent value="practice">
                 <PerformanceCharts 
                    attempts={practiceAttempts} 
                    isMockExam={false} 
                    isOwnDashboard={isOwnDashboard} 
                    compositeScores={[]}
                    sectionScores={sectionScores}
                    timePerQuestion={timePerQuestion}
                />
            </TabsContent>
        </Tabs>
      </div>
    </>
  );
}

export default function StudentDashboard({ studentId, attempts, isLoading, compositeScores, sectionScores, timePerQuestion }: { 
    studentId?: string; 
    attempts: TestSummaryData[]; 
    isLoading: boolean;
    compositeScores: CompositeScoreData[];
    sectionScores: SectionScoresData[];
    timePerQuestion: TimePerQuestionData[];
}) {
    return (
        <StudentDashboardContent 
            studentId={studentId} 
            attempts={attempts} 
            isLoading={isLoading}
            compositeScores={compositeScores}
            sectionScores={sectionScores}
            timePerQuestion={timePerQuestion}
        />
    )
}

    