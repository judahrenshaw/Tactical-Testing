'use client';
import type {
  Test,
  TestSection,
  AnswerAttempt,
  TestSummaryData,
  Student,
} from '@/app/lib/types';
import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../ui/card';
import { Button } from '../ui/button';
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
import { Progress } from '../ui/progress';
import { RadioGroup, RadioGroupItem } from '../ui/radio-group';
import { Label } from '../ui/label';
import {
  Circle,
  Minus,
  CheckCircle,
  Eye,
  EyeOff,
  Calculator,
  X,
} from 'lucide-react';
import AnswerGrid from './answer-sheet';
import QuestionControls from './question-controls';
import TestSummary from './test-summary';
import { useAuth } from '@/contexts/auth-context';
import { useScaleCharts } from '@/hooks/use-scale-charts';
import { Skeleton } from '../ui/skeleton';
import DesmosCalculator from './desmos-calculator';

const DEFAULT_ANSWER_CHOICES = ['A', 'B', 'C', 'D'];

function getInitialAnswers(section: TestSection): AnswerAttempt[] {
  return Array.from({ length: section.questionCount }, (_, i) => ({
    questionNumber: i + 1,
    crossedOutAnswers: [],
    isDit: false,
    isDash: false,
    timeSpent: 0,
    isFinal: false,
  }));
}

interface TestInProgressProps {
  test: Test;
  section: TestSection;
  onFinishTest: () => void;
  isInstaGrade: boolean;
  isMockExam?: boolean;
  examSections?: TestSection[];
}

export default function TestInProgress({
  test,
  section: initialSection,
  onFinishTest,
  isInstaGrade,
  isMockExam = false,
  examSections = [],
}: TestInProgressProps) {
  const { user } = useAuth();
  const { getChartForTest, isLoading: areChartsLoading } = useScaleCharts();

  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
  const currentSection = isMockExam
    ? examSections[currentSectionIndex]
    : initialSection;

  const [answers, setAnswers] = useState<AnswerAttempt[]>(() =>
    getInitialAnswers(currentSection)
  );
  const [currentQuestion, setCurrentQuestion] = useState(1);
  const [timeRemaining, setTimeRemaining] = useState(
    currentSection.timeInMinutes * 60
  );
  const [isTestFinished, setIsTestFinished] = useState(false);
  const [isGrading, setIsGrading] = useState(false);
  const [isPristine, setIsPristine] = useState(true);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isRevealMode, setIsRevealMode] = useState(false);
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);
  const [testSummaryData, setTestSummaryData] = useState<
    Omit<TestSummaryData, 'id' | 'completedAt'>[]
  >([]);

  const timeMultiplier =
    user?.role === 'Student'
      ? (user as Student).accommodations?.timeMultiplier || 1
      : 1;

  useEffect(() => {
    setAnswers(getInitialAnswers(currentSection));
    setTimeRemaining(currentSection.timeInMinutes * 60 * timeMultiplier);
    setCurrentQuestion(1);
    setIsPristine(true);
    setIsCalculatorOpen(false);
    setIsRevealMode(false);
  }, [currentSection, timeMultiplier]);

  useEffect(() => {
    if (isTestFinished || isPristine) return;

    const timer = setInterval(() => {
      setTimeRemaining((prevTime) => {
        if (prevTime > 1) {
          setAnswers((prevAnswers) =>
            prevAnswers.map((ans, index) =>
              index === currentQuestion - 1
                ? { ...ans, timeSpent: ans.timeSpent + 1 }
                : ans
            )
          );
          return prevTime - 1;
        } else {
          handleGradeOrFinish(); // Auto-finish when timer reaches zero
          return 0;
        }
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isTestFinished, currentQuestion, isPristine, handleGradeOrFinish]);

  const handleAnswerSelect = (value: string) => {
    setIsPristine(false);
    setAnswers((prev) =>
      prev.map((ans, i) =>
        i === currentQuestion - 1
          ? {
              ...ans,
              selectedAnswer: value,
              firstAnswer: ans.firstAnswer === undefined ? value : ans.firstAnswer,
            }
          : ans
      )
    );
  };

  const handleCrossOut = (choice: string) => {
    setAnswers((prev) =>
      prev.map((ans, i) => {
        if (i !== currentQuestion - 1) return ans;
        const crossed = ans.crossedOutAnswers.includes(choice)
          ? ans.crossedOutAnswers.filter((c) => c !== choice)
          : [...ans.crossedOutAnswers, choice];
        return { ...ans, crossedOutAnswers: crossed };
      })
    );
  };

  const handleMark = (markType: 'isDit' | 'isDash') => {
    setAnswers((prev) =>
      prev.map((ans, i) =>
        i === currentQuestion - 1 ? { ...ans, [markType]: !ans[markType] } : ans
      )
    );
  };

  const handleResetAnswer = () => {
    setAnswers((prev) =>
      prev.map((ans, i) =>
        i === currentQuestion - 1
          ? {
              ...ans,
              selectedAnswer: undefined,
              crossedOutAnswers: [],
              isDit: false,
              isDash: false,
            }
          : ans
      )
    );
  };

  const calculateScore = useCallback(
    (
      section: TestSection,
      finalAnswers: AnswerAttempt[]
    ): Omit<TestSummaryData, 'id' | 'completedAt'> => {
      const rawScore = finalAnswers.reduce((score, ans, index) => {
        const isCorrect =
          ans.selectedAnswer === section.answers[index]?.trim();
        return isCorrect ? score + 1 : score;
      }, 0);

      let scaledScore = 0;
      const scaleChart = getChartForTest(test, section.name);
      if (scaleChart) {
        const mapping = scaleChart.scale.find((m) => m.raw === rawScore);
        scaledScore = mapping ? mapping.scaled : 0;
      }

      return {
        test,
        sectionName: section.name,
        answers: finalAnswers,
        rawScore,
        scaledScore,
        totalTime: section.timeInMinutes * 60 - timeRemaining,
        isMockExam,
      };
    },
    [test, timeRemaining, getChartForTest, isMockExam]
  );

  const handleGradeOrFinish = useCallback(() => {
    const finalAnswers = answers.map((a) => ({ ...a, isFinal: true }));
    // We can't use the state updater function form of setAnswers here because
    // it won't be updated in time for calculateScore.
    setAnswers(finalAnswers);

    const summary = calculateScore(currentSection, finalAnswers);

    if (isMockExam) {
      const updatedSummaries = [...testSummaryData, summary];
      setTestSummaryData(updatedSummaries);

      if (currentSectionIndex < examSections.length - 1) {
        // Move to the next section
        setCurrentSectionIndex(currentSectionIndex + 1);
      } else {
        // Finished the last section of the mock exam
        setIsTestFinished(true);
        setIsGrading(true);
      }
    } else {
      // This is a single practice section
      setTestSummaryData([summary]);
      setIsTestFinished(true);
      setIsGrading(true);
    }
  }, [
    answers,
    calculateScore,
    currentSection,
    isMockExam,
    testSummaryData,
    currentSectionIndex,
    examSections.length,
  ]);

  const confirmGrade = () => {
    setIsConfirming(false);
    handleGradeOrFinish();
  };

  const answerChoices = currentSection.answerChoices || DEFAULT_ANSWER_CHOICES;

  const currentAnswer = answers[currentQuestion - 1];
  const correctAnswer = currentSection.answers[currentQuestion - 1]?.trim();

  const progress = (currentQuestion / currentSection.questionCount) * 100;
  const minutes = Math.floor(timeRemaining / 60);
  const seconds = timeRemaining % 60;

  if (areChartsLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Skeleton className="h-96 w-full max-w-4xl" />
      </div>
    );
  }

  if (isGrading) {
    return (
      <TestSummary data={testSummaryData} onStartNewTest={onFinishTest} isMockExam={isMockExam} />
    );
  }

  return (
    <div className="container mx-auto max-w-7xl py-4 sm:py-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Test Content */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="font-headline text-2xl">
                    {test.title} - {currentSection.name}
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Question {currentQuestion} of {currentSection.questionCount}
                  </p>
                </div>
                <div className="flex flex-col items-end">
                  <div className="text-lg font-semibold">
                    {minutes}:{seconds < 10 ? `0${seconds}` : seconds}
                  </div>
                  <p className="text-xs text-muted-foreground">Time Remaining</p>
                </div>
              </div>
              <Progress value={progress} className="mt-4" />
            </CardHeader>
            <CardContent className="space-y-6">
              <p className="font-semibold text-lg">Question {currentQuestion}</p>
              {isRevealMode ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 rounded-md bg-green-100 p-3 text-green-800 dark:bg-green-900/50 dark:text-green-300">
                    <CheckCircle className="h-5 w-5" />
                    <span className="font-semibold">
                      Correct Answer: {correctAnswer}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Explanation would appear here.
                  </p>
                </div>
              ) : (
                <RadioGroup
                  value={currentAnswer?.selectedAnswer || ''}
                  onValueChange={handleAnswerSelect}
                  className="grid grid-cols-1 gap-4 sm:grid-cols-2"
                >
                  {answerChoices.map((choice) => {
                    const isCrossedOut =
                      currentAnswer?.crossedOutAnswers.includes(choice);
                    return (
                      <div key={choice} className="flex items-center gap-3">
                        <RadioGroupItem
                          value={choice}
                          id={`q${currentQuestion}-c${choice}`}
                          disabled={isCrossedOut}
                        />
                        <Label
                          htmlFor={`q${currentQuestion}-c${choice}`}
                          className={`flex-1 rounded-md border p-3 transition-colors ${
                            isCrossedOut
                              ? 'cursor-not-allowed text-muted-foreground line-through'
                              : 'cursor-pointer hover:bg-accent'
                          }`}
                        >
                          {choice}
                        </Label>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleCrossOut(choice)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    );
                  })}
                </RadioGroup>
              )}
               {isCalculatorOpen && <DesmosCalculator />}
            </CardContent>
            <CardFooter className="flex flex-col gap-4">
              <QuestionControls
                onNext={() =>
                  setCurrentQuestion((q) =>
                    Math.min(q + 1, currentSection.questionCount)
                  )
                }
                onPrev={() => setCurrentQuestion((q) => Math.max(q - 1, 1))}
                onReset={handleResetAnswer}
                onGrade={() => setIsConfirming(true)}
                onToggleCalculator={() => setIsCalculatorOpen(o => !o)}
                isCalculatorOpen={isCalculatorOpen}
                isFirstQuestion={currentQuestion === 1}
                isLastQuestion={currentQuestion === currentSection.questionCount}
                isInstaGrade={isInstaGrade}
              />
              <div className="flex w-full items-center justify-between pt-4">
                <div className="flex items-center gap-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleMark('isDit')}
                    className={
                      currentAnswer?.isDit ? 'bg-primary text-primary-foreground' : ''
                    }
                  >
                    <Circle className="mr-2 h-3 w-3" /> Dit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleMark('isDash')}
                    className={
                      currentAnswer?.isDash ? 'bg-primary text-primary-foreground' : ''
                    }
                  >
                    <Minus className="mr-2 h-3 w-3" /> Dash
                  </Button>
                </div>
                {isInstaGrade && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsRevealMode(!isRevealMode)}
                  >
                    {isRevealMode ? (
                      <EyeOff className="mr-2 h-4 w-4" />
                    ) : (
                      <Eye className="mr-2 h-4 w-4" />
                    )}
                    {isRevealMode ? 'Hide' : 'Reveal'} Answer
                  </Button>
                )}
              </div>
            </CardFooter>
          </Card>
        </div>

        {/* Right: Answer Sheet */}
        <div className="order-first lg:order-last">
          <Card>
            <CardHeader>
              <CardTitle className="font-headline">Answer Sheet</CardTitle>
            </CardHeader>
            <CardContent>
              <AnswerGrid
                section={currentSection}
                answers={answers}
                currentQuestion={currentQuestion}
                onQuestionSelect={setCurrentQuestion}
              />
            </CardContent>
          </Card>
        </div>
      </div>

      <AlertDialog open={isConfirming} onOpenChange={setIsConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure you want to finish this section?</AlertDialogTitle>
            <AlertDialogDescription>
              {isMockExam && currentSectionIndex < examSections.length - 1
                ? 'You cannot return to this section. You will proceed to the next section.'
                : 'Any unanswered questions will be marked as incorrect. You cannot return to this section once you finish.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmGrade}>
              {isMockExam && currentSectionIndex < examSections.length - 1 ? 'Next Section' : 'Finish & Grade'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
