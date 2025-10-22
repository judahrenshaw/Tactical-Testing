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
import { mockTests } from '@/app/lib/mock-data';
import type { Test } from '@/app/lib/types';
import TestInProgress from '@/components/practice/test-in-progress';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

export default function PracticePage() {
  const [selectedTest, setSelectedTest] = useState<Test | null>(null);
  const [selectedSection, setSelectedSection] = useState<string | null>(null);
  const [isTestStarted, setIsTestStarted] = useState(false);
  const [isInstaGrade, setIsInstaGrade] = useState(true);

  const handleTestSelect = (testId: string) => {
    const test = mockTests.find((t) => t.id === testId) || null;
    setSelectedTest(test);
    setSelectedSection(null);
  };

  const handleStartTest = () => {
    if (selectedTest && selectedSection) {
      setIsTestStarted(true);
    }
  };
  
  const handleFinishTest = () => {
    setIsTestStarted(false);
    // Keep selection for review, or clear them:
    // setSelectedTest(null);
    // setSelectedSection(null);
  };

  if (isTestStarted && selectedTest && selectedSection) {
    return (
      <TestInProgress
        test={selectedTest}
        sectionName={selectedSection}
        onFinishTest={handleFinishTest}
        isInstaGrade={isInstaGrade}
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
              <Select onValueChange={handleTestSelect} value={selectedTest?.id}>
                <SelectTrigger id="test-select">
                  <SelectValue placeholder="Select a test..." />
                </SelectTrigger>
                <SelectContent>
                  {mockTests.map((test) => (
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
                  onValueChange={setSelectedSection}
                  disabled={!selectedTest}
                  value={selectedSection || ''}
                >
                  <SelectTrigger id="section-select">
                    <SelectValue placeholder="Select a section..." />
                  </SelectTrigger>
                  <SelectContent>
                    {selectedTest.sections.map((section) => (
                      <SelectItem key={section} value={section}>
                        {section}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            
            <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                    <Label htmlFor="insta-grade-mode" className="text-base">
                    Insta-Grade Mode
                    </Label>
                    <p className="text-sm text-muted-foreground">
                    Get immediate feedback on each answer.
                    </p>
                </div>
                <Switch
                    id="insta-grade-mode"
                    checked={isInstaGrade}
                    onCheckedChange={setIsInstaGrade}
                />
            </div>

            <Button
              onClick={handleStartTest}
              disabled={!selectedTest || !selectedSection}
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
