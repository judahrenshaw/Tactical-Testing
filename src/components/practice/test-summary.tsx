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
import { Circle, Clock, Edit, Minus } from 'lucide-react';
import { useMemo, useEffect } from 'react';
import { ScrollArea } from '../ui/scroll-area';
import { useTestAttemptsMutations } from '@/hooks/use-test-attempts.tsx';

interface TestSummaryProps {
  data: Omit<TestSummaryData, 'id' | 'completedAt'>; // Accept data without id and completedAt
  onStartNewTest: () => void;
}

export default function TestSummary({ data, onStartNewTest }: TestSummaryProps) {
  const { test, sectionName, answers, totalTime, rawScore, scaledScore } = data;
  const { addAttempt } = useTestAttemptsMutations();

  useEffect(() => {
    // This effect runs once when the component mounts to add the attempt.
    addAttempt(data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  const totalAnswered = useMemo(() => answers.filter((a) => a.selectedAnswer).length, [answers]);
  const totalDit = useMemo(() => answers.filter((a) => a.isDit).length, [answers]);
  const totalDash = useMemo(() => answers.filter((a) => a.isDash).length, [answers]);
  const avgTimePerQuestion = useMemo(() => (totalTime / answers.length).toFixed(1), [totalTime, answers.length]);

  return (
    <div className="container mx-auto max-w-4xl py-8">
      <Card>
        <CardHeader>
          <CardTitle className="font-headline text-2xl">
            Section Completed: {test.title} - {sectionName}
          </CardTitle>
          <CardDescription>
            Here's a summary of your performance in this practice session.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-center">
            <div className="p-4 rounded-lg bg-muted">
                <h3 className="text-sm font-medium text-muted-foreground">Scaled Score</h3>
                <p className="text-2xl font-bold">{scaledScore}</p>
            </div>
            <div className="p-4 rounded-lg bg-muted">
                <h3 className="text-sm font-medium text-muted-foreground">Raw Score</h3>
                <p className="text-2xl font-bold">{rawScore} / {answers.length}</p>
            </div>
            <div className="p-4 rounded-lg bg-muted">
                <h3 className="text-sm font-medium text-muted-foreground">Total Time</h3>
                <p className="text-2xl font-bold">{Math.floor(totalTime / 60)}m {Math.floor(totalTime % 60)}s</p>
            </div>
             <div className="p-4 rounded-lg bg-muted">
                <h3 className="text-sm font-medium text-muted-foreground">Ave. Time/Q</h3>
                <p className="text-2xl font-bold">{avgTimePerQuestion}s</p>
            </div>
          </div>
          
          <div>
            <h3 className="text-lg font-semibold mb-2 font-headline">Your Answers</h3>
            <ScrollArea className="h-72 rounded-md border">
                <div className="p-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {answers.map(ans => (
                            <div key={ans.questionNumber} className="flex items-center justify-between text-sm p-2 rounded-md bg-secondary/50">
                                <div className="flex items-center gap-2">
                                   <span className="font-bold">Q{ans.questionNumber}</span>
                                   <div className="flex items-center gap-2 text-muted-foreground">
                                    {ans.isDit && <Circle className="h-4 w-4" title="DIT - Flagged for review"/>}
                                    {ans.isDash && <Minus className="h-4 w-4" title="DASH - Marked as guess"/>}
                                   </div>
                                </div>
                                <div className="flex items-center gap-4">
                                   <span className="font-mono text-base">{ans.selectedAnswer || '--'}</span>
                                   <div className="flex items-center gap-1" title="Time spent">
                                        <Clock className="h-4 w-4" />
                                        <span>{ans.timeSpent.toFixed(0)}s</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </ScrollArea>
          </div>
        </CardContent>
        <CardFooter className="flex-col sm:flex-row gap-2 justify-end">
           <Button variant="outline">
              View Detailed Report
          </Button>
          <Button onClick={onStartNewTest}>
            <Edit className="mr-2 h-4 w-4" />
            Start Another Section
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
