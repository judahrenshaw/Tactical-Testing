'use client';
import { PageHeader } from '@/components/page-header';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
import { Button } from '@/components/ui/button';
import { useTestAttempts, useTestAttemptsMutations } from '@/hooks/use-test-attempts';
import ClientOnly from '@/components/client-only';
import { useState } from 'react';
import type { TestSummaryData } from '@/app/lib/types';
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

function ResultsPageContent() {
  const { attempts, isLoading } = useTestAttempts();
  const { deleteAttempt } = useTestAttemptsMutations();
  const [attemptToDelete, setAttemptToDelete] = useState<TestSummaryData | null>(null);

  const handleDeleteClick = (attempt: TestSummaryData) => {
    setAttemptToDelete(attempt);
  };

  const confirmDelete = (attemptId: string) => {
    deleteAttempt(attemptId);
    setAttemptToDelete(null);
  };


  if (isLoading) {
    return (
      <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
        <Card>
          <CardHeader>
            <CardTitle className="font-headline">Loading Results...</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-48 w-full animate-pulse rounded-lg bg-muted"></div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <>
      <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
        <Card>
          <CardHeader>
            <CardTitle className="font-headline">Completed Sections</CardTitle>
            <CardDescription>
              A history of all your completed practice sections.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {attempts.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/30 py-16 text-center">
                <h3 className="font-headline text-lg">No Attempts Yet</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Complete a practice section to see your results here.
                </p>
              </div>
            ) : (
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
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              aria-haspopup="true"
                              size="icon"
                              variant="ghost"
                            >
                              <MoreHorizontal className="h-4 w-4" />
                              <span className="sr-only">Toggle menu</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem>View Details</DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive focus:bg-destructive/10"
                              onClick={() => handleDeleteClick(attempt)}
                            >
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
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
  return (
    <div className="flex-1 space-y-4">
      <PageHeader
        title="Results"
        description="Review your past performance and track your progress."
      />
      <ClientOnly>
        <ResultsPageContent />
      </ClientOnly>
    </div>
  );
}
