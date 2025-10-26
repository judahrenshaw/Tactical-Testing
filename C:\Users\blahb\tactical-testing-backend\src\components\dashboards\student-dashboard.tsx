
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
import type { Student, TimePerQuestionData } from '@/app/lib/types';
import { useAuth } from '@/contexts/auth-context';
import { useMemo } from 'react';
import { Skeleton } from '../ui/skeleton';
import { useUsers } from '@/hooks/use-users';
import Link from 'next/link';
import { ScoreProgressChart, type SectionScoresData } from '../charts/score-progress-chart';
import { CompositeScoreChart, type CompositeScoreData } from '../charts/composite-score-chart';
import { TimePerQuestionChart } from '../charts/time-per-question-chart';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface ChartData {
    compositeScores?: CompositeScoreData[];
    sectionScores: SectionScoresData[];
    timePerQuestion: TimePerQuestionData[];
}

function PerformanceCharts({
    isMockExam,
    isOwnDashboard,
    chartData,
}: {
    isMockExam: boolean;
    isOwnDashboard: boolean;
    chartData: ChartData;
}) {

    const { compositeScores, sectionScores, timePerQuestion } = chartData;

    const hasData = sectionScores.length > 0 || (isMockExam && compositeScores && compositeScores.length > 0);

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
            {isMockExam && compositeScores && compositeScores.length > 0 && (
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
    isLoading,
    mockExamData,
    practiceData
}: { 
    studentId?: string, 
    isLoading: boolean,
    mockExamData: ChartData,
    practiceData: ChartData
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
                    isMockExam={true} 
                    isOwnDashboard={isOwnDashboard} 
                    chartData={mockExamData}
                />
            </TabsContent>
            <TabsContent value="practice">
                 <PerformanceCharts
                    isMockExam={false} 
                    isOwnDashboard={isOwnDashboard} 
                    chartData={practiceData}
                />
            </TabsContent>
        </Tabs>
      </div>
    </>
  );
}

export default function StudentDashboard({ 
    studentId, 
    isLoading,
    mockExamData,
    practiceData,
}: { 
    studentId?: string; 
    isLoading: boolean;
    mockExamData: ChartData;
    practiceData: ChartData;
}) {
    return (
        <StudentDashboardContent 
            studentId={studentId} 
            isLoading={isLoading}
            mockExamData={mockExamData}
            practiceData={practiceData}
        />
    )
}
