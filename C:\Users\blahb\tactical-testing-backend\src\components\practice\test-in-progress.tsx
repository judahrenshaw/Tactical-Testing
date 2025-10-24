'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import type { Test, TestSection, AnswerAttempt, TestSummaryData, Student } from '@/app/lib/types';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  CheckCircle,
  XCircle,
} from 'lucide-react';
import AnswerGrid from './answer-sheet';
import QuestionControls from './question-controls';
import TestSummary from './test-summary';
import { useAuth } from '@/contexts/auth-context';
import { useScaleCharts } from '@/hooks/use-scale-charts';
import DesmosCalculator from './desmos-calculator';

interface TestInProgressProps {
  test: Test;
  section: TestSection;
  onFinishTest: () => void;
  isInstaGrade?: boolean;
  isMockExam?: boolean;
  examSections?: TestSection[];
}

export default function TestInProgress({
  test,
  section,
  onFinishTest,
  isInstaGrade = false,
  isMockExam = false,
  examSections = [],
}: TestInProgressProps) {
  const { user } = useAuth();
  const { getChartForTest } = useScaleCharts();

  const studentTimeMultiplier = useMemo(() => {
    if (user?.role === 'Student') {
      const student = user as Student;
      return student.accommodations?.timeMultiplier || 1;
    }
    return 1;
  }, [user]);
  
  const sectionsToRun = useMemo(() => (isMockExam ? examSections : [section]), [isMockExam, examSections, section]);
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
  const currentSection = sectionsToRun[currentSectionIndex];

  const timeLimit = useMemo(() => {
    return currentSection.timeInMinutes * 60 * studentTimeMultiplier;
  }, [currentSection, studentTimeMultiplier]);

  const [timeRemaining, setTimeRemaining] = useState(timeLimit);
  const [currentQuestion, setCurrentQuestion] = useState(1);
  
  const initialAnswers = useMemo(() => {
    return Array.from({ length: currentSection.questionCount }, (_, i) => ({
      questionNumber: i + 1,
      crossedOutAnswers: [],
      isDit: false,
      isDash: false,
      timeSpent: 0,
      isFinal: false,
      selectedAnswer: undefined,
      firstAnswer: undefined,
    }));
  }, [currentSection.questionCount]);

  const [answers, setAnswers] = useState<AnswerAttempt[]>(initialAnswers);
  const [sectionStartTime, setSectionStartTime] = useState(0);
  const [lastTickTime, setLastTickTime] = useState(0);

  const [isTestFinished, setIsTestFinished] = useState(false);
  const [finishedSectionsData, setFinishedSectionsData] = useState<Omit<TestSummaryData, 'id' | 'completedAt'>[]>([]);

  const handleFinishSection = useCallback(() => {
    const { rawScore, scaledScore } = calculateScore(currentSection, answers);
    const totalTime = isInstaGrade ? answers.reduce((acc, a) => acc + a.timeSpent, 0) : Math.round((Date.now() - sectionStartTime) / 1000);

    const summary: Omit<TestSummaryData, 'id' | 'completedAt'> = {
      test: test,
      sectionName: currentSection.name,
      answers: answers,
      totalTime: totalTime,
      rawScore,
      scaledScore,
      isMockExam,
    };
    
    setFinishedSectionsData(prev => [...prev, summary]);

    if (currentSectionIndex < sectionsToRun.length - 1) {
      setCurrentSectionIndex(prev => prev + 1);
    } else {
      setIsTestFinished(true);
    }
  }, [answers, currentSection, currentSectionIndex, sectionsToRun.length, isMockExam, sectionStartTime, test, isInstaGrade]);

  useEffect(() => {
    // Reset state when the section changes
    setTimeRemaining(timeLimit);
    setCurrentQuestion(1);
    setAnswers(initialAnswers);
    setSectionStartTime(Date.now());
    setLastTickTime(Date.now());
  }, [currentSection, timeLimit, initialAnswers]);

  useEffect(() => {
    if (isTestFinished) return;

    const timer = setInterval(() => {
        const now = Date.now();
        const timeDelta = now - lastTickTime;
        setLastTickTime(now);

        setAnswers(prevAnswers => {
          const newAnswers = [...prevAnswers];
          const answerIndex = currentQuestion - 1;
          const currentAnswer = newAnswers[answerIndex];
          if (currentAnswer && !currentAnswer.isFinal) {
             currentAnswer.timeSpent += Math.round(timeDelta / 1000);
          }
          return newAnswers;
        });

        if (!isInstaGrade) {
            setTimeRemaining((prevTime) => {
                if (prevTime <= (timeDelta / 1000)) {
                  clearInterval(timer);
                  handleFinishSection();
                  return 0;
                }
                return prevTime - (timeDelta / 1000);
            });
        }
    }, 1000);

    return () => clearInterval(timer);
  }, [sectionStartTime, lastTickTime, currentQuestion, isInstaGrade, handleFinishSection, isTestFinished]);

  const handleAnswerChange = useCallback((questionNumber: number, newAnswer: Partial<AnswerAttempt>) => {
    setAnswers(prev => {
        const newAnswers = [...prev];
        const answerIndex = questionNumber - 1;
        if (newAnswers[answerIndex]) {
            newAnswers[answerIndex] = { ...newAnswers[answerIndex], ...newAnswer };
        }
        return newAnswers;
    });
  }, []);

  const calculateScore = (sectionData: TestSection, sectionAnswers: AnswerAttempt[]) => {
    const rawScore = sectionAnswers.reduce((score, attempt, index) => {
      const correctAnswer = sectionData.answers[index];
      const answerToGrade = isInstaGrade ? attempt.firstAnswer : attempt.selectedAnswer;
      if (answerToGrade && answerToGrade === correctAnswer) {
        return score + 1;
      }
      return score;
    }, 0);

    const scaleChart = getChartForTest(test, sectionData.name);
    let scaledScore = -1;
    if (scaleChart) {
      const mapping = scaleChart.scale.find(s => s.raw === rawScore);
      scaledScore = mapping ? mapping.scaled : -1;
    }
    return { rawScore, scaledScore };
  };

  const handleQuestionSelect = (questionNumber: number) => {
    setCurrentQuestion(questionNumber);
  };

  const handleNext = useCallback(() => {
    if (currentQuestion < currentSection.questionCount) {
      setCurrentQuestion((prev) => prev + 1);
    } else if (isInstaGrade) {
        handleFinishSection();
    }
  }, [currentQuestion, currentSection.questionCount, isInstaGrade, handleFinishSection]);

  const handlePrev = () => {
    if (currentQuestion > 1) {
      setCurrentQuestion((prev) => prev - 1);
    }
  };
  
  const handleAutoAdvance = useCallback(() => {
    setTimeout(() => {
        handleNext();
    }, 1000);
  }, [handleNext]);


  if (isTestFinished) {
    return (
      <TestSummary
        data={finishedSectionsData}
        onStartNewTest={onFinishTest}
        isMockExam={isMockExam}
      />
    );
  }

  const progress = (timeLimit - timeRemaining) / timeLimit * 100;
  const minutes = Math.floor(timeRemaining / 60);
  const seconds = Math.floor(timeRemaining % 60);
  const currentAnswer = answers[currentQuestion - 1];

  if (!currentAnswer || !currentSection) return <div>Loading...</div>;

  return (
    <div className="flex h-screen flex-col">
      <header className="flex items-center justify-between border-b p-4">
        <h1 className="font-headline text-xl">
          {test.title} - {currentSection.name}
        </h1>
        <div className="flex items-center gap-4">
          {!isInstaGrade && (
            <div className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                <span className="font-mono text-lg">
                {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
                </span>
            </div>
          )}
          <Button onClick={handleFinishSection} variant="destructive">
            Finish Section
          </Button>
        </div>
      </header>
      {!isInstaGrade && (
        <div className="relative flex-1">
            <Progress value={progress} className="absolute top-0 w-full h-1" />
        </div>
      )}

      <main className="grid flex-1 grid-cols-1 md:grid-cols-[1fr_280px] lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col p-6 overflow-y-auto">
          <div className="mx-auto w-full max-w-3xl">
             <div className="mb-8 flex items-center justify-between">
                <h2 className="text-xl font-semibold">
                    Question {currentQuestion}
                </h2>
                <div className="flex items-center gap-2">
                    <Button onClick={handlePrev} disabled={currentQuestion === 1} variant="outline" size="icon">
                        <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button onClick={handleNext} disabled={currentQuestion === currentSection.questionCount && !isInstaGrade} variant="outline" size="icon">
                        <ChevronRight className="h-4 w-4" />
                    </Button>
                </div>
            </div>

            <div className="space-y-6">
                <div className="min-h-[100px] rounded-lg bg-muted p-4">
                    <p>Question content for question {currentQuestion} would appear here.</p>
                     {isInstaGrade && currentAnswer.firstAnswer && (
                        <div className="mt-4 p-4 rounded-md border text-sm">
                            {currentAnswer.firstAnswer === currentSection.answers[currentQuestion - 1] ? (
                                <p className="flex items-center gap-2 text-green-600"><CheckCircle className="h-4 w-4" /> Correct!</p>
                            ) : (
                                <p className="flex items-center gap-2 text-red-600"><XCircle className="h-4 w-4" /> Incorrect. The correct answer is {currentSection.answers[currentQuestion - 1]}.</p>
                            )}
                        </div>
                    )}
                </div>

                <QuestionControls 
                    answer={currentAnswer}
                    answerChoices={currentSection.answerChoices}
                    correctAnswer={currentSection.answers[currentQuestion - 1]}
                    onAnswerChange={(newAnswer) => handleAnswerChange(currentQuestion, newAnswer)}
                    isInstaGrade={isInstaGrade}
                    onAdvance={handleAutoAdvance}
                />
                
                {currentSection.name === 'Math' && <DesmosCalculator />}
            </div>
          </div>
        </div>

        <aside className="border-l bg-card p-6">
          <h3 className="font-headline text-lg mb-4">Answer Sheet</h3>
          <AnswerGrid
            section={currentSection}
            answers={answers}
            currentQuestion={currentQuestion}
            onQuestionSelect={handleQuestionSelect}
          />
        </aside>
      </main>
    </div>
  );
}
