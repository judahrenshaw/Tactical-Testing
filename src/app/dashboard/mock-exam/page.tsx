
'use client';

import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { useState, useEffect } from 'react';
import type { Test, Student, TestSection } from '@/app/lib/types';
import TestInProgress from '@/components/practice/test-in-progress';
import { useAuth } from '@/contexts/auth-context';
import { notFound } from 'next/navigation';
import { useTests } from '@/hooks/use-tests';

const SECTION_ORDER = ['English', 'Math', 'Reading', 'Science', 'Writing'];

type SavedExamState = {
    testId: string;
    examSections: TestSection[];
    answers: any[]; // Can't be more specific without circular dependency
    currentQuestion: number;
    currentSectionIndex: number;
    timeRemaining: number;
    testSummaryData: any[];
}


function MockExamPageContent() {
  const { user } = useAuth();
  const { tests, isLoading } = useTests();
  const [selectedTest, setSelectedTest] = useState<Test | null>(null);
  const [isExamStarted, setIsExamStarted] = useState(false);
  const [savedState, setSavedState] = useState<SavedExamState | null>(null);
  const [showResumeDialog, setShowResumeDialog] = useState(false);

  useEffect(() => {
    try {
        const savedJson = localStorage.getItem('inProgressMockExam');
        if (savedJson) {
            const state: SavedExamState = JSON.parse(savedJson);
            const testForState = tests?.find(t => t.id === state.testId);
            if (testForState) {
                setSavedState(state);
                setSelectedTest(testForState);
                setShowResumeDialog(true);
            } else {
                localStorage.removeItem('inProgressMockExam');
            }
        }
    } catch (error) {
        console.error("Could not parse saved mock exam state:", error);
        localStorage.removeItem('inProgressMockExam');
    }
  }, [tests]);

  const handleTestSelect = (testId: string) => {
    const test = tests?.find((t) => t.id === testId) || null;
    setSelectedTest(test);
  };

  const handleStartExam = () => {
    if (selectedTest) {
      setIsExamStarted(true);
    }
  };

  const handleFinishExam = () => {
    setIsExamStarted(false);
    setSelectedTest(null);
    localStorage.removeItem('inProgressMockExam');
  };

  const resumeAttempt = () => {
    if (savedState) {
        setIsExamStarted(true);
        setShowResumeDialog(false);
    }
  }

  const discardAttempt = () => {
    localStorage.removeItem('inProgressMockExam');
    setShowResumeDialog(false);
    setSavedState(null);
    setSelectedTest(null);
  }
  
  if (!user || user.role !== 'Student') {
    return notFound();
  }

  if (isExamStarted && selectedTest) {
    const student = user as Student;
    const studentAccommodations = 'accommodations' in student ? student.accommodations : undefined;
    
    let sectionsToUse: TestSection[];

    if (savedState) {
        sectionsToUse = savedState.examSections;
    } else {
        const filteredSections = selectedTest.sections.filter(section => {
            if (section.name === 'Science' && studentAccommodations?.optionalScience === false) {
                return false;
            }
            if (section.name === 'Writing' && studentAccommodations?.optionalWriting === false) {
                return false;
            }
            return true;
        });

        sectionsToUse = [...filteredSections].sort((a, b) => {
            return SECTION_ORDER.indexOf(a.name) - SECTION_ORDER.indexOf(b.name);
        });
    }

    return (
      <TestInProgress
        test={selectedTest}
        // We pass the first section; the component will handle the full composite
        section={sectionsToUse[0]}
        onFinishTest={handleFinishExam}
        isInstaGrade={false}
        isMockExam={true}
        examSections={sectionsToUse}
        initialState={savedState}
      />
    );
  }

  return (
    <>
      <PageHeader
        title="Mock Exam"
        description="Take a full-length mock exam to simulate test day."
      />
      <div className="mx-auto w-full max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle className="font-headline">
              Start a New Mock Exam
            </CardTitle>
            <CardDescription>
              Select a test book to begin a full composite exam.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="test-select">
                Test Book
              </label>
              <Select onValueChange={handleTestSelect} value={selectedTest?.id || ''} disabled={isLoading || showResumeDialog}>
                <SelectTrigger id="test-select">
                  <SelectValue placeholder={isLoading ? "Loading tests..." : "Select a test..."} />
                </SelectTrigger>
                <SelectContent>
                  {tests?.map((test) => (
                    <SelectItem key={test.id} value={test.id}>
                      {test.title} - Test {test.testNumber}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              onClick={handleStartExam}
              disabled={!selectedTest || isLoading || showResumeDialog}
              className="w-full"
              size="lg"
            >
              Start Mock Exam
            </Button>
          </CardContent>
        </Card>
      </div>

       <AlertDialog open={showResumeDialog} onOpenChange={setShowResumeDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Resume In-Progress Exam?</AlertDialogTitle>
            <AlertDialogDescription>
              We found an incomplete mock exam for{' '}
              <span className="font-semibold">{selectedTest?.title}</span>.
              Would you like to resume where you left off?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={resumeAttempt}>Resume</AlertDialogAction>
            <AlertDialogCancel onClick={discardAttempt}>
              Discard & Start New
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}


export default function MockExamPage() {
    return <MockExamPageContent />;
}
