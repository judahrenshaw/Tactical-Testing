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
import type { TestSummaryData, Student } from '@/app/lib/types';
import { useAuth } from '@/contexts/auth-context';
import { useMemo, useState } from 'react';
import { Skeleton } from '../ui/skeleton';
import { useUsers } from '@/hooks/use-users';
import { useRouter } from 'next/navigation';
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

function DeleteAttemptDialog({
  attempt,
  open,
  onOpenChange,
  onDelete,
}: {
  attempt: TestSummaryData | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: (attemptId: string) => void;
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
          <AlertDialogAction onClick={() => onDelete(attempt.id)}>
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ResultsTable({
  attempts,
  onDeleteClick,
  isMockExam,
}: {
  attempts: TestSummaryData[];
  onDeleteClick: (attempt: TestsummaryData) => void;
  isMockExam: boolean;
}) {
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

  // Group mock exams by completion date
  const groupedMockExams = useMemo(() => {
    if (!isMockExam) return [];
    const groups: Record<string, TestSummaryData[]> = {};
    attempts.forEach(attempt => {
      const dateKey = new Date(attempt.completedAt).toISOString().split('T')[0];
      if (!groups[dateKey]) {
        groups[dateKey] = [];
      }
      groups[dateKey].push(attempt);
    });
    return Object.values(groups);
  }, [attempts, isMockExam]);

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Test</TableHead>
          <TableHead>Section</TableHead>
          <TableHead>Date</TableHead>
          <TableHead>Scaled Score</TableHead>
          <TableHead>
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {isMockExam ? (
            groupedMockExams.map((group, index) => (
                group.map((attempt, attemptIndex) => (
                    <TableRow key={attempt.id}>
                        {attemptIndex === 0 && (
                            <TableCell rowSpan={group.length} className="font-medium align-top pt-4">
                                {attempt.test.title} - Test {attempt.test.testNumber}
                            </TableCell>
                        )}
                        <TableCell>{attempt.sectionName}</TableCell>
                        <TableCell>{new Date(attempt.completedAt).toLocaleDateString()}</TableCell>
                        <TableCell>{attempt.scaledScore}</TableCell>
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
                  </TableRow>
                ))
            ))
        ) : (
            attempts.map((attempt) => (
              <TableRow key={attempt.id}>
                <TableCell className="font-medium">
                  {attempt.test.title} - Test {attempt.test.testNumber}
                </TableCell>
                <TableCell>{attempt.sectionName}</TableCell>
                <TableCell>
                  {new Date(attempt.completedAt).toLocaleDateString()}
                </TableCell>
                <TableCell>{attempt.scaledScore}</TableCell>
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
              </TableRow>
            ))
        )}
      </TableBody>
    </Table>
  );
}


function StudentDashboardContent({ studentId }: { studentId?: string }) {
  const { attempts, isLoading: isAttemptsLoading } = useTestAttempts(studentId);
  const { user: authUser } = useAuth();
  const { users, isLoading: isUsersLoading } = useUsers();
  const router = useRouter();
  
  const user = useMemo(() => {
    if (studentId) {
        return users.find(u => u.id === studentId) as Student | undefined;
    }
    return authUser as Student | null;
  }, [studentId, authUser, users]);
  
  const isOwnDashboard = !studentId || authUser?.id === studentId;
  const isLoading = isAttemptsLoading || isUsersLoading;

  const deleteAttempt = useDeleteAttempt(studentId);
  const [attemptToDelete, setAttemptToDelete] = useState<TestSummaryData | null>(null);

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

  const handleDeleteClick = (attempt: TestSummaryData) => {
    setAttemptToDelete(attempt);
  };

  const confirmDelete = (attemptId: string) => {
    deleteAttempt(attemptId);
    setAttemptToDelete(null);
  };

  if (isLoading || (!isOwnDashboard && !user)) {
    return (
        <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
            <PageHeader
                title={isOwnDashboard ? "Your Dashboard" : "Student Dashboard"}
                description="Loading results and progress..."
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
        title={isOwnDashboard ? "Your Dashboard" : `${user?.name}'s Dashboard`}
        description={isOwnDashboard ? "Review your performance and track your progress." : `Viewing results for ${user?.name}.`}
      />
      <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
        <Tabs defaultValue="practice">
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

export default function StudentDashboard({ studentId }: { studentId?: string }) {
    return (
        <StudentDashboardContent studentId={studentId} />
    )
}
