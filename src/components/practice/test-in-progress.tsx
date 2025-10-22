'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import type { Test, TestSection, AnswerAttempt, TestSummaryData } from '@/app/lib/types';
import { getMockTestSection } from '@/app/lib/mock-data';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import TestSummary from './test-summary';
import QuestionControls from './question-controls';
import AnswerGrid from './answer-sheet';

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

  const currentAnswer = answers[currentQuestion - 1];

  return (
    <div className="flex flex-col h-screen">
      <header className="sticky top-0 z-10 bg-background/95 backdrop-blur-sm border-b">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16">
            <div className="flex flex-col">
                <h1 className="text-xl font-bold font-headline">{test.title}</h1>
                <p className="text-sm text-muted-foreground">
                Test {test.testNumber} - {section.name} Section
                </p>
            </div>
             <Button onClick={handleFinish} size="lg">
                <Check className="mr-2 h-4 w-4" /> Finish Section
            </Button>
            </div>
        </div>
      </header>
      <main className="flex-1 grid md:grid-cols-3 gap-8 p-4 sm:p-6 lg:p-8">
        <div className="md:col-span-2 flex flex-col items-center justify-center h-full">
            <div className="w-full max-w-md space-y-8">
                <div className="flex items-center justify-between">
                    <Button variant="outline" onClick={handlePrev} disabled={currentQuestion === 1}>
                        <ArrowLeft className="mr-2 h-4 w-4" /> Previous
                    </Button>
                    <div className="text-center">
                        <p className="text-sm text-muted-foreground">Question</p>
                        <p className="text-4xl font-bold">{currentQuestion}</p>
                    </div>
                    <Button variant="outline" onClick={handleNext} disabled={currentQuestion === section.questionCount}>
                        Next <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                </div>

                {currentAnswer && section && (
                     <QuestionControls 
                        questionNumber={currentQuestion}
                        section={section}
                        answer={currentAnswer}
                        onAnswerChange={handleAnswerChange}
                     />
                )}
            </div>
        </div>
        <aside className="hidden md:block border-l pl-8">
            <h3 className="text-lg font-semibold mb-4">Answer Grid</h3>
            <AnswerGrid
                section={section}
                answers={answers}
                onQuestionSelect={navigate}
                currentQuestion={currentQuestion}
            />
        </aside>
      </main>
    </div>
  );
}
