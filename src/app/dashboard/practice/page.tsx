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
import type { Test, TestSection } from '@/app/lib/types';
import TestInProgress from '@/components/practice/test-in-progress';
import { useTests } from '@/hooks/use-tests';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection } from 'firebase/firestore';

function PracticePageContent() {
  const firestore = useFirestore();
  
  const testsCollectionRef = useMemoFirebase(() => {
    if (!firestore) return null;
    return collection(firestore, 'tests');
  }, [firestore]);

  const { data: tests, isLoading } = useCollection<Test>(testsCollectionRef);

  const [selectedTest, setSelectedTest] = useState<Test | null>(null);
  const [selectedSection, setSelectedSection] = useState<TestSection | null>(null);
  const [isTestStarted, setIsTestStarted] = useState(false);

  const handleTestSelect = (testId: string) => {
    const test = tests?.find((t) => t.id === testId) || null;
    setSelectedTest(test);
    setSelectedSection(null);
  };

  const handleSectionSelect = (sectionId: string) => {
    const section = selectedTest?.sections.find(s => s.id === sectionId) || null;
    setSelectedSection(section);
  }

  const handleStartTest = () => {
    if (selectedTest && selectedSection) {
      setIsTestStarted(true);
    }
  };
  
  const handleFinishTest = () => {
    setIsTestStarted(false);
  };

  if (isTestStarted && selectedTest && selectedSection) {
    return (
      <TestInProgress
        test={selectedTest}
        section={selectedSection}
        onFinishTest={handleFinishTest}
        isInstaGrade={true}
      />
    );
  }

  return (
    <div className="flex flex-col h-screen">
      <PageHeader
        title="Practice Test"
        description="Choose a test and section to begin."
      />
      <div className="flex-1 flex items-center justify-center p-4">
        <Card className="w-full max-w-2xl">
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
                  disabled={!selectedTest}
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
              disabled={!selectedTest || !selectedSection || isLoading}
              className="w-full"
              size="lg"
            >
              Start Section Practice
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}


export default function PracticePage() {
    return <PracticePageContent />
}
