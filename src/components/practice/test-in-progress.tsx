'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import type { Test, TestSection, AnswerAttempt, TestSummaryData } from '@/app/lib/types';
import { getMockTestSection } from '@/app/lib/mock-data';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import AnswerSheet from './answer-sheet';
import TestSummary from './test-summary';

interface TestInProgressProps {
  test: Test;
  sectionName: string;
  onFinishTest: () => void;
}

export default function TestInProgress({ test, sectionName, onFinishTest }: TestInProgressProps) {
  const [section, setSection] = useState<TestSection | null>(null);
  const [answers, setAnswers] = useState<AnswerAttempt[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState(1);
  const [startTime, setStartTime] = useState(0);
  const [questionStartTime, setQuestionStartTime] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [totalTime, setTotalTime] = useState(0);

  useEffect(() => {
    const sectionData = getMockTestSection(sectionName);
    setSection(sectionData);
    setAnswers(
      Array.from({ length: sectionData.questionCount }, (_, i) => ({
        questionNumber: i + 1,
        crossedOutAnswers: [],
        isDit: false,
        isDash: false,
        timeSpent: 0,
      }))
    );
    setStartTime(Date.now());
    setQuestionStartTime(Date.now());
  }, [sectionName]);

  const recordTime = useCallback(() => {
    if (!section) return;
    const now = Date.now();
    const timeSpent = (now - questionStartTime) / 1000; // in seconds

    setAnswers((prev) => {
        const newAnswers = [...prev];
        const currentAnswer = newAnswers[currentQuestion - 1];
        if(currentAnswer){
            newAnswers[currentQuestion - 1] = {
                ...currentAnswer,
                timeSpent: currentAnswer.timeSpent + timeSpent,
            };
        }
        return newAnswers;
    });

    setQuestionStartTime(now);
  }, [currentQuestion, questionStartTime, section]);


  const handleAnswerChange = (questionNumber: number, newAnswer: Partial<AnswerAttempt>) => {
    setAnswers((prev) =>
      prev.map((ans, i) =>
        i === questionNumber - 1 ? { ...ans, ...newAnswer } : ans
      )
    );
  };
  
  const navigate = useCallback((newQuestion: number) => {
    if (!section) return;
    if (newQuestion >= 1 && newQuestion <= section.questionCount) {
        recordTime();
        setCurrentQuestion(newQuestion);
        const element = document.getElementById(`question-${newQuestion}`);
        element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [section, recordTime]);

  const handleNext = () => {
    if (section && currentQuestion < section.questionCount) {
      navigate(currentQuestion + 1);
    }
  };

  const handlePrev = () => {
    if (currentQuestion > 1) {
      navigate(currentQuestion - 1);
    }
  };

  const handleFinish = () => {
    recordTime();
    setTotalTime((Date.now() - startTime) / 1000); // total time in seconds
    setIsFinished(true);
  };

  const summaryData: TestSummaryData | null = useMemo(() => {
    if (!isFinished || !section) return null;
    return {
        test,
        sectionName,
        answers,
        totalTime,
    }
  }, [isFinished, test, sectionName, answers, totalTime, section]);


  if (!section) {
    return <div>Loading test...</div>;
  }
  
  if (isFinished && summaryData) {
    return <TestSummary data={summaryData} onStartNewTest={onFinishTest} />;
  }

  return (
    <div className="flex flex-col h-full">
      <header className="sticky top-0 z-10 bg-background/95 backdrop-blur-sm border-b">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16">
            <div className="flex flex-col">
                <h1 className="text-xl font-bold font-headline">{test.title}</h1>
                <p className="text-sm text-muted-foreground">
                Test {test.testNumber} - {section.name} Section
                </p>
            </div>
            <div className="flex items-center gap-2">
                <Button variant="outline" onClick={handlePrev} disabled={currentQuestion === 1}>
                    <ArrowLeft className="mr-2 h-4 w-4" /> Previous
                </Button>
                <Button variant="outline" onClick={handleNext} disabled={currentQuestion === section.questionCount}>
                    Next <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
                 <Button onClick={handleFinish}>
                    <Check className="mr-2 h-4 w-4" /> Finish Section
                </Button>
            </div>
            </div>
        </div>
      </header>
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
        <div className="max-w-7xl mx-auto">
            <AnswerSheet
                section={section}
                answers={answers}
                onAnswerChange={handleAnswerChange}
                currentQuestion={currentQuestion}
            />
        </div>
      </main>
    </div>
  );
}
