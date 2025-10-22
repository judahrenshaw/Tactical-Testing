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
import {
  studentProgressData,
  studentAnalyticsData,
} from '@/app/lib/mock-data';

export default function StudentDashboard() {
  return (
    <div className="flex flex-col">
      <PageHeader
        title="Your Dashboard"
        description="Ready for your next session? Let's get started."
        actions={
          <Button>
            <BookOpenCheck />
            Start Practice Test
          </Button>
        }
      />
      <div className="grid gap-6 p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0 xl:grid-cols-2">
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="font-headline">Score Progress</CardTitle>
            <CardDescription>
              Your scaled scores from recent test attempts.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScoreProgressChart data={studentProgressData} />
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="font-headline">
              Average Time Per Question
            </CardTitle>
            <CardDescription>
              Your pacing on mock exams compared to the ideal time.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TimePerQuestionChart data={studentAnalyticsData.timePerQuestion} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
