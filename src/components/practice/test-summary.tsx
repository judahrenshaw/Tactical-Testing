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
import { Edit, ArrowLeft } from 'lucide-react';
import { useMemo, useEffect } from 'react';
import { useAddMultipleAttempts } from '@/hooks/use-test-attempts';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { useRouter } from 'next/navigation';

interface TestSummaryProps {
  data: Omit<TestSummaryData, 'id' | 'completedAt'>[]; // Array for one or more sections
  onStartNewTest?: () => void; // Optional for detail view
  isMockExam?: boolean;
  isReview?: boolean; // New prop to indicate if it's a review page
}

export default function TestSummary({ data, onStartNewTest, isMockExam = false, isReview = false }: TestSummaryProps) {
  const addMultipleAttempts = useAddMultipleAttempts();
  const router = useRouter();

  useEffect(() => {
    // Only save the attempt if it's a new test, not a review of an old one.
    if (!isReview && data && data.length > 0) {
      addMultipleAttempts(data);
    }
  }, [isReview, data, addMultipleAttempts]);

  const compositeScore = useMemo(() => {
    if (!isMockExam || data.length < 4) return null; // Typically need 4 sections for a composite
    const relevantSections = data.filter(d => ['English', 'Math', 'Reading', 'Science'].includes(d.sectionName));
    if (relevantSections.length < 4) return null;

    const avg = relevantSections.reduce((sum, d) => sum + d.scaledScore, 0) / relevantSections.length;
    return Math.round(avg);
  }, [data, isMockExam]);

  const firstAttempt = data[0];
  if (!firstAttempt) return null; // Should not happen if data is not empty

  const { test } = firstAttempt;
  
  const title = isReview 
    ? `Test Review: ${test.title}` 
    : isMockExam 
    ? `Mock Exam Completed: ${test.title}` 
    : `Section Completed: ${test.title} - ${firstAttempt.sectionName}`;
    
  const description = isReview
    ? "Reviewing your performance for the test attempt below."
    : isMockExam
    ? "Here's a summary of your performance across all sections." 
    : "Here's a summary of your performance in this practice session.";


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
          {compositeScore && (
               <div className="rounded-lg bg-primary text-primary-foreground text-center p-4">
                  <h3 className="text-sm font-medium uppercase tracking-wider">Composite Score</h3>
                  <p className="text-4xl font-bold">{compositeScore}</p>
              </div>
          )}
          
          <div>
            <h3 className="text-lg font-semibold mb-2 font-headline">Score Breakdown</h3>
            <div className="overflow-hidden rounded-md border">
              <Table>
                  <TableHeader>
                      <TableRow>
                          <TableHead>Section</TableHead>
                          <TableHead className="text-right">Scaled Score</TableHead>
                          <TableHead className="text-right">Raw Score</TableHead>
                          <TableHead className="text-right">Time</TableHead>
                          <TableHead className="text-right">Avg. Time/Q</TableHead>
                      </TableRow>
                  </TableHeader>
                  <TableBody>
                      {data.map(summary => (
                          <TableRow key={summary.sectionName}>
                              <TableCell className="font-medium">{summary.sectionName}</TableCell>
                              <TableCell className="text-right">{summary.scaledScore}</TableCell>
                              <TableCell className="text-right">{summary.rawScore} / {summary.answers.length}</TableCell>
                              <TableCell className="text-right">{Math.floor(summary.totalTime / 60)}m {Math.floor(summary.totalTime % 60)}s</TableCell>
                              <TableCell className="text-right">{(summary.totalTime / summary.answers.length).toFixed(1)}s</TableCell>
                          </TableRow>
                      ))}
                  </TableBody>
              </Table>
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex-col sm:flex-row gap-2 justify-end">
            {isReview ? (
                <Button variant="outline" onClick={() => router.push('/dashboard/results')}>
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back to All Results
                </Button>
            ) : (
                <>
                    <Button variant="outline" onClick={() => router.push('/dashboard/results')}>
                        View All Results
                    </Button>
                    <Button onClick={onStartNewTest}>
                        <Edit className="mr-2 h-4 w-4" />
                        Start Another Session
                    </Button>
                </>
            )}
        </CardFooter>
      </Card>
    </div>
  );
}
