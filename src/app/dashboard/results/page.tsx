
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
import { useTestAttempts, useDeleteAttempt } from '@/hooks/use-test-attempts';
import type { TestSummaryData } from '@/app/lib/types';
import { useAuth } from '@/contexts/auth-context';
import { useMemo, useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { MoreHorizontal } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import Link from 'next/link';
import { cn } from '@/lib/utils';

function DeleteAttemptDialog({
  attempt,
  open,
  onOpenChange,
  onDelete,
}: {
  attempt: TestSummaryData | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: (studentId: string, attemptId: string) => void;
}) {
  if (!attempt) return null;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. This will permanently delete this
            test attempt for{' '}
            <span className="font-semibold">{attempt.sectionName}</span> on{' '}
            <span className="font-semibold">
              {new Date(attempt.completedAt).toLocaleDateString()}
            </span>
            .
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={() => onDelete(attempt.studentId, attempt.id)}>
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function MockExamResultCard({
    examGroup,
    onDeleteClick,
    canDelete,
  }: {
    examGroup: TestSummaryData[];
    onDeleteClick: (attempt: TestSummaryData) => void;
    canDelete: boolean;
  }) {
    const firstAttempt = examGroup[0];
    if (!firstAttempt) return null;
  
    const compositeScore = useMemo(() => {
        const sections = ['English', 'Math', 'Reading'];
        const relevantSections = examGroup.filter((d) => sections.includes(d.sectionName));
        if (relevantSections.length < sections.length) return null;
    
        const avg = relevantSections.reduce((sum, d) => sum + d.scaledScore, 0) / relevantSections.length;
        return Math.round(avg);
    }, [examGroup]);

    const stemScore = useMemo(() => {
        const sections = ['Math', 'Science'];
        const relevantSections = examGroup.filter((d) => sections.includes(d.sectionName));
        if (relevantSections.length < sections.length) return null;

        const avg = relevantSections.reduce((sum, d) => sum + d.scaledScore, 0) / relevantSections.length;
        return Math.round(avg);
    }, [examGroup]);

    const hasScienceAttempt = useMemo(() => {
        return examGroup.some(attempt => attempt.sectionName === 'Science');
    }, [examGroup]);
  
    return (
      <Card>
        <CardHeader className="flex flex-row items-start justify-between">
          <div>
            <CardTitle className="font-headline text-xl">
              {firstAttempt.test.title} - Test {firstAttempt.test.testNumber}
            </CardTitle>
            <CardDescription>
              Completed on {new Date(firstAttempt.completedAt).toLocaleDateString()}
            </CardDescription>
          </div>
          {canDelete && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button aria-haspopup="true" size="icon" variant="ghost">
                  <MoreHorizontal className="h-4 w-4" />
                  <span className="sr-only">Toggle menu</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem>View Details</DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive focus:bg-destructive/10"
                  onClick={() => onDeleteClick(firstAttempt)}
                >
                  Delete Entire Exam
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {(compositeScore !== null || stemScore !== null) && (
             <div className={cn("grid grid-cols-1 gap-4", hasScienceAttempt && "sm:grid-cols-2")}>
                {compositeScore !== null && (
                    <div className="rounded-lg bg-muted text-center p-4">
                    <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
                        Composite Score
                    </h3>
                    <p className="text-4xl font-bold">{compositeScore}</p>
                    </div>
                )}
                {stemScore !== null && (
                    <div className="rounded-lg bg-muted text-center p-4">
                    <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
                        STEM Score
                    </h3>
                    <p className="text-4xl font-bold">{stemScore}</p>
                    </div>
                )}
             </div>
          )}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Section</TableHead>
                <TableHead className="text-right">Scaled Score</TableHead>
                <TableHead className="text-right">Raw Score</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {examGroup.map((attempt) => (
                <TableRow key={attempt.id}>
                  <TableCell className="font-medium">{attempt.sectionName}</TableCell>
                  <TableCell className="text-right">{attempt.scaledScore}</TableCell>
                  <TableCell className="text-right">
                    {attempt.rawScore} / {attempt.answers.length}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    );
}

function ResultsTable({
  attempts,
  onDeleteClick,
  isMockExam,
  canDelete,
}: {
  attempts: TestSummaryData[];
  onDeleteClick: (attempt: TestSummaryData) => void;
  isMockExam: boolean;
  canDelete: boolean;
}) {
  const groupedMockExams = useMemo(() => {
    if (!isMockExam) return [];
    const groups: Record<string, TestSummaryData[]> = {};
    attempts.forEach(attempt => {
      if (!attempt.sessionId) return;
      if (!groups[attempt.sessionId]) {
        groups[attempt.sessionId] = [];
      }
      groups[attempt.sessionId].push(attempt);
    });
    return Object.values(groups).sort((a,b) => new Date(b[0].completedAt).getTime() - new Date(a[0].completedAt).getTime());
  }, [attempts, isMockExam]);

  if (attempts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/30 py-16 text-center">
        <h3 className="font-headline text-lg">No Attempts Yet</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Complete a {isMockExam ? 'mock exam' : 'practice section'} to see your results here.
        </p>
        <Button asChild className="mt-4">
            <Link href={isMockExam ? '/dashboard/mock-exam' : '/dashboard/practice'}>
                Start a New Session
            </Link>
        </Button>
      </div>
    );
  }

  if (isMockExam) {
    return (
      <div className="space-y-6">
        {groupedMockExams.map((group, index) => (
          <MockExamResultCard
            key={group[0].sessionId || index}
            examGroup={group}
            onDeleteClick={onDeleteClick}
            canDelete={canDelete}
          />
        ))}
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Test</TableHead>
          <TableHead>Section</TableHead>
          <TableHead>Date</TableHead>
          <TableHead>Scaled Score</TableHead>
          {canDelete && <TableHead><span className="sr-only">Actions</span></TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
            {attempts.map((attempt) => (
              <TableRow key={attempt.id}>
                <TableCell className="font-medium">
                  {attempt.test.title} - Test {attempt.test.testNumber}
                </TableCell>
                <TableCell>{attempt.sectionName}</TableCell>
                <TableCell>
                  {new Date(attempt.completedAt).toLocaleDateString()}
                </TableCell>
                <TableCell>{attempt.scaledScore}</TableCell>
                {canDelete && (
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button aria-haspopup="true" size="icon" variant="ghost">
                          <MoreHorizontal className="h-4 w-4" />
                          <span className="sr-only">Toggle menu</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem>View Details</DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive focus:text-destructive focus:bg-destructive/10" onClick={() => onDeleteClick(attempt)}>
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                )}
              </TableRow>
            ))}
      </TableBody>
    </Table>
  );
}

function ResultsPageContent() {
  const { user: authUser, isAuthLoading: isUserLoading } = useAuth();
  // The studentId prop on useTestAttempts is optional. If not provided, it will use the authUser's uid.
  // For the main results page, we want to show the logged-in user's results, so we don't pass a studentId.
  const { attempts, isLoading: isAttemptsLoading } = useTestAttempts();
  const deleteAttempt = useDeleteAttempt();
  const [attemptToDelete, setAttemptToDelete] = useState<TestSummaryData | null>(null);

  const isLoading = isUserLoading || isAttemptsLoading;
  
  // A student cannot delete their own attempts. Only admins can.
  // For other users viewing this page (e.g. an educator viewing a student's page), this should be handled by routing/permissions.
  const canDelete = authUser?.role === 'Admin' || authUser?.role === 'Super Admin';
  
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
    practice.sort((a,b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
    mock.sort((a,b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
    return { practiceAttempts: practice, mockExamAttempts: mock };
  }, [attempts]);

  const handleDeleteClick = (attempt: TestSummaryData) => {
    if (!canDelete) return;
    setAttemptToDelete(attempt);
  };

  const confirmDelete = (studentId: string, attemptId: string) => {
    deleteAttempt(studentId, attemptId);
    setAttemptToDelete(null);
  };

  if (isLoading) {
    return (
        <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
            <PageHeader
                title="Your Results"
                description="Loading your test history..."
            />
             <div className="grid gap-6">
                <Card><CardHeader><Skeleton className="h-6 w-1/2"/><Skeleton className="h-4 w-1/3"/></CardHeader><CardContent><Skeleton className="h-56 w-full"/></CardContent></Card>
             </div>
        </div>
    )
  }

  return (
    <>
      <PageHeader
        title="Your Results"
        description="Review your performance from all completed tests."
      />
      <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
        <Tabs defaultValue="mock_exams">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="practice">Practice Sections</TabsTrigger>
            <TabsTrigger value="mock_exams">Mock Exams</TabsTrigger>
          </TabsList>
          <TabsContent value="practice">
            <Card>
              <CardHeader>
                <CardTitle className="font-headline">Practice Sections</CardTitle>
                <CardDescription>
                  Results from your individual section practice sessions.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResultsTable
                  attempts={practiceAttempts}
                  onDeleteClick={handleDeleteClick}
                  isMockExam={false}
                  canDelete={canDelete}
                />
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="mock_exams">
            <Card>
              <CardHeader>
                <CardTitle className="font-headline">Mock Exams</CardTitle>
                <CardDescription>
                  Results from your full-length mock exams.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResultsTable
                  attempts={mockExamAttempts}
                  onDeleteClick={handleDeleteClick}
                  isMockExam={true}
                  canDelete={canDelete}
                />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
      <DeleteAttemptDialog
        attempt={attemptToDelete}
        open={!!attemptToDelete}
        onOpenChange={() => setAttemptToDelete(null)}
        onDelete={confirmDelete}
      />
    </>
  );
}


export default function ResultsPage() {
    return <ResultsPageContent />;
}
