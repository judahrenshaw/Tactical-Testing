'use client';

import type { TestSummaryData } from '@/app/lib/types';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Clock, Edit } from 'lucide-react';
import { useMemo, useEffect } from 'react';
import { useTestAttemptsMutations } from '@/hooks/use-test-attempts.tsx';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

interface TestSummaryProps {
  data: Omit<TestSummaryData, 'id' | 'completedAt'>[]; // Now an array
  onStartNewTest: () => void;
  isMockExam?: boolean;
}

export default function TestSummary({ data, onStartNewTest, isMockExam = false }: TestSummaryProps) {
  const { addAttempt } = useTestAttemptsMutations();

  useEffect(() => {
    // This effect runs once when the component mounts to add all attempts.
    data.forEach(attemptData => {
        addAttempt(attemptData);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const compositeScore = useMemo(() => {
    if (!isMockExam || data.length === 0) return null;
    const avg = data.reduce((sum, d) => sum + d.scaledScore, 0) / data.length;
    return Math.round(avg);
  }, [data, isMockExam]);

  const firstAttempt = data[0];
  if (!firstAttempt) return null; // Should not happen if data is not empty

  const { test } = firstAttempt;
  const title = isMockExam ? `Mock Exam Completed: ${test.title}` : `Section Completed: ${test.title} - ${firstAttempt.sectionName}`;
  const description = isMockExam ? "Here's a summary of your performance across all sections." : "Here's a summary of your performance in this practice session.";


  return (
    <div className="container mx-auto max-w-4xl py-8">
      <Card>
        <CardHeader>
          <CardTitle className="font-headline text-2xl">
            {title}
          </CardTitle>
          <CardDescription>
            {description}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-center">
            {compositeScore && (
                 <div className="p-4 rounded-lg bg-primary text-primary-foreground col-span-2 lg:col-span-4">
                    <h3 className="text-sm font-medium">Composite Score</h3>
                    <p className="text-3xl font-bold">{compositeScore}</p>
                </div>
            )}
          </div>
          
          <div>
            <h3 className="text-lg font-semibold mb-2 font-headline">Score Breakdown</h3>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Section</TableHead>
                        <TableHead>Scaled Score</TableHead>
                        <TableHead>Raw Score</TableHead>
                        <TableHead>Time</TableHead>
                        <TableHead>Avg. Time/Q</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {data.map(summary => (
                        <TableRow key={summary.sectionName}>
                            <TableCell className="font-medium">{summary.sectionName}</TableCell>
                            <TableCell>{summary.scaledScore}</TableCell>
                            <TableCell>{summary.rawScore} / {summary.answers.length}</TableCell>
                            <TableCell>{Math.floor(summary.totalTime / 60)}m {Math.floor(summary.totalTime % 60)}s</TableCell>
                            <TableCell>{(summary.totalTime / summary.answers.length).toFixed(1)}s</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
          </div>
        </CardContent>
        <CardFooter className="flex-col sm:flex-row gap-2 justify-end">
           <Button variant="outline">
              View Detailed Report
          </Button>
          <Button onClick={onStartNewTest}>
            <Edit className="mr-2 h-4 w-4" />
            Start Another Session
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
