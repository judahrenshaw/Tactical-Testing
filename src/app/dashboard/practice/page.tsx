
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
import type { Test, TestSection } from '@/app/lib/types';
import TestInProgress from '@/components/practice/test-in-progress';
import { useTests } from '@/hooks/use-tests';

type SavedPracticeState = {
    testId: string;
    sectionId: string;
    answers: any[]; // Can't be more specific without circular dependency
    currentQuestion: number;
}

function PracticePageContent() {
  const { tests, isLoading } = useTests();

  const [selectedTest, setSelectedTest] = useState<Test | null>(null);
  const [selectedSection, setSelectedSection] = useState<TestSection | null>(
    null
  );
  const [isTestStarted, setIsTestStarted] = useState(false);
  const [savedState, setSavedState] = useState<SavedPracticeState | null>(null);
  const [showResumeDialog, setShowResumeDialog] = useState(false);


  useEffect(() => {
    try {
        const savedJson = localStorage.getItem('inProgressPracticeTest');
        if (savedJson) {
            const state: SavedPracticeState = JSON.parse(savedJson);
            const testForState = tests?.find(t => t.id === state.testId);
            const sectionForState = testForState?.sections.find(s => s.id === state.sectionId);
            
            if (testForState && sectionForState) {
                setSavedState(state);
                setSelectedTest(testForState);
                setSelectedSection(sectionForState);
                setShowResumeDialog(true);
            } else {
                localStorage.removeItem('inProgressPracticeTest');
            }
        }
    } catch (error) {
        console.error("Could not parse saved practice state:", error);
        localStorage.removeItem('inProgressPracticeTest');
    }
  }, [tests]);


  const handleTestSelect = (testId: string) => {
    const test = tests?.find((t) => t.id === testId) || null;
    setSelectedTest(test);
    setSelectedSection(null);
  };

  const handleSectionSelect = (sectionId: string) => {
    const section =
      selectedTest?.sections.find((s) => s.id === sectionId) || null;
    setSelectedSection(section);
  };

  const handleStartTest = () => {
    if (selectedTest && selectedSection) {
      setIsTestStarted(true);
    }
  };

  const handleFinishTest = () => {
    setIsTestStarted(false);
    setSelectedTest(null);
    setSelectedSection(null);
    localStorage.removeItem('inProgressPracticeTest');
  };

  const resumeAttempt = () => {
    if (savedState) {
        setIsTestStarted(true);
        setShowResumeDialog(false);
    }
  }

  const discardAttempt = () => {
    localStorage.removeItem('inProgressPracticeTest');
    setShowResumeDialog(false);
    setSavedState(null);
    setSelectedTest(null);
    setSelectedSection(null);
  }

  if (isTestStarted && selectedTest && selectedSection) {
    return (
      <TestInProgress
        test={selectedTest}
        section={selectedSection}
        onFinishTest={handleFinishTest}
        isInstaGrade={true}
        initialState={savedState}
      />
    );
  }

  return (
    <>
      <PageHeader
        title="Practice Test"
        description="Choose a test and section to begin."
      />
      <div className="mx-auto w-full max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle className="font-headline">
              Start a New Practice Session
            </CardTitle>
            <CardDescription>
              Select a test book and the section you want to practice.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="test-select">
                Test Book
              </label>
              <Select
                onValueChange={handleTestSelect}
                value={selectedTest?.id || ''}
                disabled={isLoading || showResumeDialog}
              >
                <SelectTrigger id="test-select">
                  <SelectValue
                    placeholder={
                      isLoading ? 'Loading tests...' : 'Select a test...'
                    }
                  />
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

            {selectedTest && (
              <div className="space-y-2">
                <label
                  className="text-sm font-medium"
                  htmlFor="section-select"
                >
                  Section
                </label>
                <Select
                  onValueChange={handleSectionSelect}
                  disabled={!selectedTest || showResumeDialog}
                  value={selectedSection?.id || ''}
                >
                  <SelectTrigger id="section-select">
                    <SelectValue placeholder="Select a section..." />
                  </SelectTrigger>
                  <SelectContent>
                    {selectedTest.sections.map((section) => (
                      <SelectItem key={section.id} value={section.id}>
                        {section.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <Button
              onClick={handleStartTest}
              disabled={!selectedTest || !selectedSection || isLoading || showResumeDialog}
              className="w-full"
              size="lg"
            >
              Start Section Practice
            </Button>
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={showResumeDialog} onOpenChange={setShowResumeDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Resume In-Progress Section?</AlertDialogTitle>
            <AlertDialogDescription>
              We found an incomplete practice section for{' '}
              <span className="font-semibold">{selectedTest?.title} - {selectedSection?.name}</span>.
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

export default function PracticePage() {
  return <PracticePageContent />;
}
