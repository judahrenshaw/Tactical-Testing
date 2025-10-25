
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
import { useState } from 'react';
import type { Test, Student, TestSection } from '@/app/lib/types';
import TestInProgress from '@/components/practice/test-in-progress';
import { useAuth } from '@/contexts/auth-context';
import { notFound } from 'next/navigation';
import { useTests } from '@/hooks/use-tests';

const SECTION_ORDER = ['English', 'Math', 'Reading', 'Science', 'Writing'];

function MockExamPageContent() {
  const { user } = useAuth();
  const { tests, isLoading } = useTests();
  const [selectedTest, setSelectedTest] = useState<Test | null>(null);
  const [isExamStarted, setIsExamStarted] = useState(false);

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
  };
  
  if (!user || user.role !== 'Student') {
    return notFound();
  }

  if (isExamStarted && selectedTest) {
    const student = user as Student;
    const studentAccommodations = 'accommodations' in student ? student.accommodations : undefined;
    
    const filteredSections = selectedTest.sections.filter(section => {
        if (section.name === 'Science' && studentAccommodations?.optionalScience === false) {
            return false;
        }
        if (section.name === 'Writing' && studentAccommodations?.optionalWriting === false) {
            return false;
        }
        return true;
    });

    const sortedSections: TestSection[] = [...filteredSections].sort((a, b) => {
        return SECTION_ORDER.indexOf(a.name) - SECTION_ORDER.indexOf(b.name);
    });

    return (
      <TestInProgress
        test={selectedTest}
        // We pass the first section; the component will handle the full composite
        section={sortedSections[0]}
        onFinishTest={handleFinishExam}
        isInstaGrade={false}
        isMockExam={true}
        examSections={sortedSections}
      />
    );
  }

  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Mock Exam"
        description="Take a full-length mock exam to simulate test day."
      />
      <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
        <Card className="w-full max-w-2xl mx-auto">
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
              <Select onValueChange={handleTestSelect} value={selectedTest?.id || ''} disabled={isLoading}>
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
              disabled={!selectedTest || isLoading}
              className="w-full"
              size="lg"
            >
              Start Mock Exam
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}


export default function MockExamPage() {
    return <MockExamPageContent />;
}
