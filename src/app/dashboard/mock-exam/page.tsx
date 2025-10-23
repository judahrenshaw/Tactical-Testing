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
import type { Test } from '@/app/lib/types';
import TestInProgress from '@/components/practice/test-in-progress';
import { useAuth } from '@/contexts/auth-context';
import { notFound } from 'next/navigation';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection } from 'firebase/firestore';

const SECTION_ORDER = ['English', 'Math', 'Reading', 'Science', 'Writing'];

function MockExamPageContent() {
  const { user } = useAuth();
  const firestore = useFirestore();

  const testsCollectionRef = useMemoFirebase(() => {
    if (!firestore) return null;
    return collection(firestore, 'tests');
  }, [firestore]);

  const { data: tests, isLoading } = useCollection<Test>(testsCollectionRef);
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
  };
  
  if (!user || user.role !== 'Student') {
    return notFound();
  }

  if (isExamStarted && selectedTest) {
    const studentAccommodations = 'accommodations' in user ? user.accommodations : undefined;
    
    const filteredSections = selectedTest.sections.filter(section => {
        if (section.name === 'Science' && studentAccommodations?.optionalScience) {
            return false;
        }
        if (section.name === 'Writing' && studentAccommodations?.optionalWriting) {
            return false;
        }
        return true;
    });

    const sortedSections = [...filteredSections].sort((a, b) => {
        return SECTION_ORDER.indexOf(a.name) - SECTION_ORDER.indexOf(b.name);
    });

    return (
      <TestInProgress
        test={selectedTest}
        // We pass the first section, the component will handle the full composite
        section={sortedSections[0]}
        onFinishTest={handleFinishExam}
        isInstaGrade={false}
        isMockExam={true}
        examSections={sortedSections}
      />
    );
  }

  return (
    <div className="flex flex-col h-screen">
      <PageHeader
        title="Mock Exam"
        description="Take a full-length mock exam to simulate test day."
      />
      <div className="flex-1 flex items-center justify-center p-4">
        <Card className="w-full max-w-2xl">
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