'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { Test, TestSection, AnswerAttempt, TestSummaryData } from '@/app/lib/types';
import { getMockTestSection, mockAnswerKeys } from '@/app/lib/mock-data';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import TestSummary from './test-summary';
import QuestionControls from './question-controls';
import { useAuth } from '@/contexts/auth-context';

interface TestInProgressProps {
  test: Test;
  sectionName: string;
  onFinishTest: () => void;
  isInstaGrade: boolean;
}

export default function TestInProgress({ test, sectionName, onFinishTest, isInstaGrade }: TestInProgressProps) {
  const { user } = useAuth();
  const [section, setSection] = useState<TestSection | null>(null);
  const [answers, setAnswers] = useState<AnswerAttempt[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState(1);
  const [startTime, setStartTime] = useState(0);
  const [questionStartTime, setQuestionStartTime] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [totalTime, setTotalTime] = useState(0);
  const [answerKey, setAnswerKey] = useState<string[]>([]);
  const advanceTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const sectionData = getMockTestSection(sectionName);
    const key = mockAnswerKeys[`${test.id}_${sectionName}`] || [];
    setSection(sectionData);
    setAnswerKey(key);

    const timeMultiplier = (user && 'accommodations' in user) ? user.accommodations.timeMultiplier : 1;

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

    return () => {
      if (advanceTimerRef.current) {
        clearTimeout(advanceTimerRef.current);
      }
    }
  }, [sectionName, test.id, user]);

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
    if (advanceTimerRef.current) {
        clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
    }
    if (!section) return;
    if (newQuestion >= 1 && newQuestion <= section.questionCount) {
        recordTime();
        setCurrentQuestion(newQuestion);
    }
  }, [section, recordTime]);

  const handleNext = useCallback(() => {
    if (section && currentQuestion < section.questionCount) {
      navigate(currentQuestion + 1);
    }
  }, [section, currentQuestion, navigate]);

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
  
  const handleCorrectAnswer = useCallback(() => {
    if (isInstaGrade && section && currentQuestion < section.questionCount) {
      advanceTimerRef.current = setTimeout(() => {
        handleNext();
      }, 1000);
    }
  }, [isInstaGrade, section, currentQuestion, handleNext]);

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
    <div className="flex flex-col items-center min-h-screen bg-muted/40 py-8">
       <div className="w-full max-w-md p-8 space-y-8">
            <header className="text-center">
                <h1 className="text-xl font-bold font-headline">{test.title}</h1>
                <p className="text-sm text-muted-foreground">
                    Test {test.testNumber} - {section.name} Section
                </p>
            </header>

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
                    key={currentQuestion} // This is crucial to reset the component
                    questionNumber={currentQuestion}
                    section={section}
                    answer={currentAnswer}
                    onAnswerChange={handleAnswerChange}
                    correctAnswer={isInstaGrade ? answerKey[currentQuestion - 1] : undefined}
                    onCorrectAnswer={handleCorrectAnswer}
                 />
            )}

            {currentQuestion === section.questionCount ? (
              <Button onClick={handleFinish} size="lg" className="w-full">
                  <Check className="mr-2 h-4 w-4" /> Finish Section
              </Button>
            ) : (
              <div className="h-11" /> // Placeholder to prevent layout shift
            )}
        </div>
    </div>
  );
}
