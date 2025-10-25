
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
import {
  Circle,
  Minus,
  CheckCircle,
  Eye,
  EyeOff,
  X,
  RefreshCw,
  StepForward,
  StepBack,
} from 'lucide-react';
import AnswerGrid from './answer-sheet';
import QuestionControls from './question-controls';
import TestSummary from './test-summary';
import { useAuth } from '@/contexts/auth-context';
import { useScaleCharts } from '@/hooks/use-scale-charts';
import { Skeleton } from '../ui/skeleton';
import DesmosCalculator from './desmos-calculator';
import { cn } from '@/lib/utils';
import Script from 'next/script';

const ODD_CHOICES_4 = ['A', 'B', 'C', 'D'];
const EVEN_CHOICES_4 = ['F', 'G', 'H', 'J'];
const ODD_CHOICES_5 = ['A', 'B', 'C', 'D', 'E'];
const EVEN_CHOICES_5 = ['F', 'G', 'H', 'J', 'K'];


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
  initialState?: any | null;
}

export default function TestInProgress({
  test,
  section: initialSection,
  onFinishTest,
  isInstaGrade,
  isMockExam = false,
  examSections = [],
  initialState = null
}: TestInProgressProps) {
  const { user } = useAuth();
  const { getChartForTest, isLoading: areChartsLoading } = useScaleCharts();

  const [currentSectionIndex, setCurrentSectionIndex] = useState(initialState?.currentSectionIndex || 0);
  const currentSection = isMockExam
    ? examSections[currentSectionIndex]
    : initialSection;

  const [answers, setAnswers] = useState<AnswerAttempt[]>(
    initialState?.answers || (() => getInitialAnswers(currentSection))
  );
  const [currentQuestion, setCurrentQuestion] = useState(initialState?.currentQuestion || 1);
  const [timeRemaining, setTimeRemaining] = useState(
    initialState?.timeRemaining || currentSection.timeInMinutes * 60
  );
  const [isTestFinished, setIsTestFinished] = useState(false);
  const [isGrading, setIsGrading] = useState(false);
  const [isPristine, setIsPristine] = useState(!initialState);
  const [isConfirming, setIsConfirming] = useState(false);
  const [reviewStage, setReviewStage] = useState<'dits' | 'dashes' | null>(null);
  const [showReviewPrompt, setShowReviewPrompt] = useState(false);
  const [isRevealMode, setIsRevealMode] = useState(false);
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);
  const [testSummaryData, setTestSummaryData] = useState<
    Omit<TestSummaryData, 'id' | 'completedAt' | 'studentId'>[]
  >(initialState?.testSummaryData || []);

  const [answerStatus, setAnswerStatus] = useState<
    'unanswered' | 'correct' | 'incorrect'
  >('unanswered');

  const timeMultiplier =
    user?.role === 'Student'
      ? (user as Student).accommodations?.timeMultiplier || 1
      : 1;

  const ditQuestionNumbers = useMemo(() => {
    return answers
      .filter(a => a.isDit)
      .map(a => a.questionNumber);
  }, [answers]);

  const dashQuestionNumbers = useMemo(() => {
    return answers
      .filter(a => a.isDash)
      .map(a => a.questionNumber);
  }, [answers]);

  const currentMarkedReviewSet = useMemo(() => {
    if (reviewStage === 'dits') return ditQuestionNumbers;
    if (reviewStage === 'dashes') return dashQuestionNumbers;
    return [];
  }, [reviewStage, ditQuestionNumbers, dashQuestionNumbers]);

  const answerChoices = useMemo(() => {
    // Always use dynamic choices for practice mode.
    if (isInstaGrade) {
        const isEven = currentQuestion % 2 === 0;
        const isMath = currentSection.name === 'Math';
        if (isMath) {
            return isEven ? EVEN_CHOICES_5 : ODD_CHOICES_5;
        }
        return isEven ? EVEN_CHOICES_4 : ODD_CHOICES_4;
    }
    
    // For mock exams, use the choices from the data if they exist.
    if (currentSection.answerChoices && currentSection.answerChoices.length > 0) {
        return currentSection.answerChoices;
    }
    
    // Fallback for mock exams if choices aren't in the data for some reason.
    const isEven = currentQuestion % 2 === 0;
    const isMath = currentSection.name === 'Math';
    if (isMath) {
      return isEven ? EVEN_CHOICES_5 : ODD_CHOICES_5;
    }
    return isEven ? EVEN_CHOICES_4 : ODD_CHOICES_4;
  }, [currentSection, currentQuestion, isInstaGrade]);

  const correctAnswer = currentSection.answers[currentQuestion - 1]?.trim();
  const canAdvance = !isInstaGrade || answerStatus !== 'unanswered' || isRevealMode;

  // Save state to localStorage
  useEffect(() => {
    if (isPristine || isTestFinished) return;

    const stateToSave = {
        testId: test.id,
        answers,
        currentQuestion,
        ...(isMockExam && {
            examSections,
            currentSectionIndex,
            timeRemaining,
            testSummaryData,
        }),
        ...(!isMockExam && { sectionId: currentSection.id })
    };

    try {
        const key = isMockExam ? 'inProgressMockExam' : 'inProgressPracticeTest';
        localStorage.setItem(key, JSON.stringify(stateToSave));
    } catch (error) {
        console.error("Could not save test state:", error);
    }
  }, [answers, currentQuestion, timeRemaining, currentSectionIndex, isPristine, isTestFinished, test.id, currentSection.id, isMockExam, examSections, testSummaryData]);


  const handleGoToNextQuestion = useCallback(() => {
    if (reviewStage) return; // Navigation handled by review buttons
    if (currentQuestion < currentSection.questionCount) {
      setCurrentQuestion(currentQuestion + 1);
      setAnswerStatus('unanswered');
      setIsRevealMode(false);
    } else {
        handleFinishAttempt();
    }
  }, [currentQuestion, currentSection.questionCount, reviewStage]);
  
  // Enter key listener
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            // In mock exams, 'Enter' always advances.
            // In practice, it only advances if the question is answered/revealed.
            if (isMockExam && !reviewStage) {
                handleGoToNextQuestion();
            } else if (isInstaGrade && canAdvance && !reviewStage) {
                handleGoToNextQuestion();
            }
        }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    
    return () => {
        window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMockExam, isInstaGrade, canAdvance, handleGoToNextQuestion, reviewStage]);

  useEffect(() => {
    if (isInstaGrade && answerStatus === 'correct') {
        const timer = setTimeout(() => {
            handleGoToNextQuestion();
        }, 700);

        return () => clearTimeout(timer);
    }
  }, [answerStatus, isInstaGrade, handleGoToNextQuestion]);

  const calculateScore = useCallback(
    (
      section: TestSection,
      finalAnswers: AnswerAttempt[]
    ): Omit<TestSummaryData, 'id' | 'completedAt'> => {
      if (!user) {
        throw new Error("User is not authenticated, cannot calculate score.");
      }
        
      const rawScore = finalAnswers.reduce((score, ans) => {
        const answerToGrade = ans.firstAnswer !== undefined ? ans.firstAnswer : ans.selectedAnswer;
        const correctChoice = section.answers[ans.questionNumber - 1]?.trim();
        
        const isCorrect = answerToGrade === correctChoice;
        return isCorrect ? score + 1 : score;
      }, 0);

      let scaledScore = 0;
      const scaleChart = getChartForTest(test, section.name);
      if (scaleChart) {
        const mapping = scaleChart.scale.find((m) => m.raw === rawScore);
        scaledScore = mapping ? mapping.scaled : 0;
      }

      const totalTime = finalAnswers.reduce(
        (sum, ans) => sum + ans.timeSpent,
        0
      );

      const summary: Omit<TestSummaryData, 'id' | 'completedAt'> = {
        test,
        sectionName: section.name,
        answers: finalAnswers,
        rawScore,
        scaledScore,
        totalTime,
        isMockExam,
        studentId: user.id
      };

      return summary;
    },
    [test, getChartForTest, isMockExam, user]
  );
  
  const handleGradeOrFinish = useCallback(() => {
    const finalAnswers = answers.map((a) => ({ ...a, isFinal: true }));
    setAnswers(finalAnswers);

    const summary = calculateScore(currentSection, finalAnswers);

    if (isMockExam) {
      const updatedSummaries = [...testSummaryData, summary];
      setTestSummaryData(updatedSummaries);

      if (currentSectionIndex < examSections.length - 1) {
        setCurrentSectionIndex(currentSectionIndex + 1);
      } else {
        setIsTestFinished(true);
        setIsGrading(true);
      }
    } else {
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

  useEffect(() => {
    let timer: NodeJS.Timeout;

    if (!isTestFinished && !isPristine) {
      timer = setInterval(() => {
        if (isMockExam) {
          setTimeRemaining((prevTime) => {
            if (prevTime > 1) {
              return prevTime - 1;
            } else {
              handleGradeOrFinish();
              return 0;
            }
          });
        }

        setAnswers((prevAnswers) =>
          prevAnswers.map((ans, index) =>
            index === currentQuestion - 1
              ? { ...ans, timeSpent: ans.timeSpent + 1 }
              : ans
          )
        );
      }, 1000);
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isTestFinished, isPristine, currentQuestion, isMockExam, handleGradeOrFinish]);

  
  useEffect(() => {
    // Only reset if we're not resuming
    if (initialState) return;

    setAnswers(getInitialAnswers(currentSection));
    if (isMockExam) {
      setTimeRemaining(currentSection.timeInMinutes * 60 * timeMultiplier);
    }
    setCurrentQuestion(1);
    setIsPristine(true);
    setIsCalculatorOpen(false);
    setIsRevealMode(false);
    setAnswerStatus('unanswered');
    setReviewStage(null);
  }, [currentSection, timeMultiplier, isMockExam, initialState]);

  const handleAnswerSelect = (value: string) => {
    if (answerStatus === 'correct' && isInstaGrade) return;

    setIsPristine(false);
    setAnswers((prev) =>
      prev.map((ans, i) =>
        i === currentQuestion - 1
          ? {
              ...ans,
              selectedAnswer: value,
              firstAnswer:
                ans.firstAnswer === undefined ? value : ans.firstAnswer,
            }
          : ans
      )
    );

    if (isInstaGrade) {
        let correctChoice = correctAnswer;
        const isEven = currentQuestion % 2 === 0;
        const isMath = currentSection.name === 'Math';
        const oddChoices = isMath ? ODD_CHOICES_5 : ODD_CHOICES_4;
        const evenChoices = isMath ? EVEN_CHOICES_5 : EVEN_CHOICES_4;
        const correctIndex = oddChoices.indexOf(correctChoice);

        if(isEven && correctIndex !== -1) {
            correctChoice = evenChoices[correctIndex];
        }

      if (value === correctChoice) {
        setAnswerStatus('correct');
      } else {
        setAnswerStatus('incorrect');
      }
    }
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
      prev.map((ans, i) => {
        if (i !== currentQuestion - 1) return ans;
        const isDit = markType === 'isDit' ? !ans.isDit : false;
        const isDash = markType === 'isDash' ? !ans.isDash : false;
        return { ...ans, isDit, isDash };
      })
    );
  };

  const handleTryAgain = () => {
    setAnswerStatus('unanswered');
    setIsRevealMode(false);
    setAnswers((prev) =>
      prev.map((ans, i) =>
        i === currentQuestion - 1
          ? {
              ...ans,
              selectedAnswer: undefined,
            }
          : ans
      )
    );
  };

  const handleFinishAttempt = () => {
    if (ditQuestionNumbers.length > 0) {
      setReviewStage('dits');
      setShowReviewPrompt(true);
    } else if (dashQuestionNumbers.length > 0) {
      setReviewStage('dashes');
      setShowReviewPrompt(true);
    } else {
      setIsConfirming(true);
    }
  };

  const startReviewingMarked = () => {
      setShowReviewPrompt(false);
      if (reviewStage === 'dits' && ditQuestionNumbers.length > 0) {
        setCurrentQuestion(ditQuestionNumbers[0]);
      } else if (reviewStage === 'dashes' && dashQuestionNumbers.length > 0) {
        setCurrentQuestion(dashQuestionNumbers[0]);
      }
  }

  const navigateMarked = (direction: 'next' | 'prev') => {
    const set = currentMarkedReviewSet;
    const currentIndex = set.indexOf(currentQuestion);
    
    if (currentIndex === -1) {
        if (set.length > 0) setCurrentQuestion(set[0]);
        return;
    }
    
    const nextIndex = direction === 'next' ? currentIndex + 1 : currentIndex - 1;

    if (nextIndex >= 0 && nextIndex < set.length) {
        setCurrentQuestion(set[nextIndex]);
    } else if (direction === 'next') {
        // At the end of the current review set
        if (reviewStage === 'dits' && dashQuestionNumbers.length > 0) {
            setReviewStage('dashes');
            setShowReviewPrompt(true);
        } else {
            setReviewStage(null);
            setIsConfirming(true);
        }
    } else if (direction === 'prev' && nextIndex < 0) {
        // At the beginning, do nothing
    }
  };

  const skipReview = () => {
    setShowReviewPrompt(false);
    if (reviewStage === 'dits' && dashQuestionNumbers.length > 0) {
      setReviewStage('dashes');
      setShowReviewPrompt(true);
    } else {
      setReviewStage(null);
      setIsConfirming(true);
    }
  };

  const confirmGrade = () => {
    setIsConfirming(false);
    handleGradeOrFinish();
  };

  const currentAnswer = answers[currentQuestion - 1];
  const progress = (currentQuestion / currentSection.questionCount) * 100;
  const minutes = Math.floor(timeRemaining / 60);
  const seconds = timeRemaining % 60;
  const showCalculator = currentSection.name === 'Math';

  if (areChartsLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Skeleton className="h-96 w-full max-w-4xl" />
      </div>
    );
  }

  if (isGrading) {
    return (
      <TestSummary
        data={testSummaryData}
        onStartNewTest={onFinishTest}
        isMockExam={isMockExam}
      />
    );
  }

  const renderFeedback = () => {
    const showIncorrect = answerStatus === 'incorrect' && !isRevealMode;
    
    let correctChoiceForDisplay = correctAnswer;
    if (isInstaGrade) {
        const isEven = currentQuestion % 2 === 0;
        const isMath = currentSection.name === 'Math';
        const oddChoices = isMath ? ODD_CHOICES_5 : ODD_CHOICES_4;
        const evenChoices = isMath ? EVEN_CHOICES_5 : EVEN_CHOICES_4;
        const correctIndex = oddChoices.indexOf(correctChoiceForDisplay);
        if (isEven && correctIndex !== -1) {
            correctChoiceForDisplay = evenChoices[correctIndex];
        }
    }
    const showCorrect = isRevealMode || answerStatus === 'correct';

    return (
        <div className="w-full min-h-[108px] flex flex-col justify-center relative">
            {/* Incorrect Feedback */}
            <div className={cn(
                "rounded-md border bg-muted p-4 transition-opacity w-full absolute top-0 left-0",
                showIncorrect ? "opacity-100" : "opacity-0 pointer-events-none"
            )}>
                <div className="flex flex-col gap-4 items-center">
                    <p className="font-semibold text-muted-foreground text-center">Not quite. Try again or reveal the answer.</p>
                    <div className="flex gap-2 justify-center">
                        <Button variant="secondary" onClick={handleTryAgain}>
                            <RefreshCw className="mr-2 h-4 w-4" /> Try Again
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => setIsRevealMode(true)}
                        >
                            <Eye className="mr-2 h-4 w-4" />
                            Reveal
                        </Button>
                    </div>
                </div>
            </div>

            {/* Correct/Reveal Feedback */}
            <div className={cn(
                "rounded-md border bg-green-100/80 dark:bg-green-900/50 p-4 space-y-2 transition-opacity w-full absolute top-0 left-0",
                showCorrect ? "opacity-100" : "opacity-0 pointer-events-none"
            )}>
                <div className="flex items-center gap-2 text-green-800 dark:text-green-300">
                    <CheckCircle className="h-5 w-5" />
                    <span className="font-semibold">
                        Correct Answer: {correctChoiceForDisplay}
                    </span>
                </div>
            </div>
        </div>
    );
  };

  const mainContent = (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="font-headline text-2xl">
              {test.title} - {currentSection.name}
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Question {currentQuestion} of {currentSection.questionCount}
            </p>
          </div>
          {isMockExam && (
            <div className="flex flex-col items-end">
              <div className="text-lg font-semibold">
                {minutes}:{seconds < 10 ? `0${seconds}` : seconds}
              </div>
              <p className="text-xs text-muted-foreground">Time Remaining</p>
            </div>
          )}
        </div>
        {reviewStage && (
            <div className="p-2 bg-accent/50 border border-accent rounded-md text-sm text-accent-foreground">
                You are reviewing questions marked with a '{reviewStage === 'dits' ? 'dit' : 'dash'}'.
            </div>
        )}
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center justify-center gap-2">
            <Button
                variant="outline"
                size="sm"
                onClick={() => handleMark('isDit')}
                className={cn(
                    'h-auto px-2 py-1 text-xs',
                    currentAnswer?.isDit ? 'bg-primary text-primary-foreground' : ''
                )}
            >
                <Circle className="mr-1.5 h-2.5 w-2.5" /> Dit
            </Button>
            <Button
                variant="outline"
                size="sm"
                onClick={() => handleMark('isDash')}
                className={cn(
                'h-auto px-2 py-1 text-xs',
                currentAnswer?.isDash ? 'bg-primary text-primary-foreground' : ''
                )}
            >
                <Minus className="mr-1.5 h-2.5 w-2.5" /> Dash
            </Button>
        </div>

        <div className="grid grid-cols-1 justify-items-center gap-4 sm:grid-cols-2">
          {answerChoices.map((choice) => {
            const isCrossedOut =
              currentAnswer?.crossedOutAnswers.includes(choice);
            const isSelected = currentAnswer?.selectedAnswer === choice;
            
            let correctChoice = correctAnswer;
            if (isInstaGrade) {
                const isEven = currentQuestion % 2 === 0;
                const isMath = currentSection.name === 'Math';
                const oddChoices = isMath ? ODD_CHOICES_5 : ODD_CHOICES_4;
                const evenChoices = isMath ? EVEN_CHOICES_5 : EVEN_CHOICES_4;
                const correctIndex = oddChoices.indexOf(correctChoice);
                if (isEven && correctIndex !== -1) {
                    correctChoice = evenChoices[correctIndex];
                }
            }

            const isCorrect = choice === correctChoice;

            let buttonVariant:
              | 'secondary'
              | 'outline'
              | 'destructive'
              | 'success' = 'outline';
              
            if (isInstaGrade) {
              if (isSelected) {
                if (answerStatus === 'correct') buttonVariant = 'success';
                else if (answerStatus === 'incorrect') buttonVariant = 'destructive';
                else buttonVariant = 'secondary';
              } else if (isRevealMode && isCorrect) {
                buttonVariant = 'success';
              }
            } else {
              if (isSelected) {
                buttonVariant = 'secondary';
              }
            }

            return (
              <div key={choice} className="flex w-full items-center gap-3">
                <Button
                  variant={buttonVariant}
                  className={cn(
                    'w-full justify-start p-3 h-auto',
                    isCrossedOut &&
                      'cursor-not-allowed text-muted-foreground line-through'
                  )}
                  onClick={() => handleAnswerSelect(choice)}
                  disabled={isCrossedOut || (isInstaGrade && answerStatus === 'correct')}
                >
                  {choice}
                </Button>
                <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => handleCrossOut(choice)}
                    aria-label={`Cross out answer ${choice}`}
                    className={cn(
                        isMockExam && 'invisible'
                    )}
                  >
                    <X className="h-4 w-4" />
                </Button>
              </div>
            );
          })}
        </div>
        
        <Progress value={progress} />

        {isCalculatorOpen && showCalculator && <DesmosCalculator />}
      </CardContent>
      <CardFooter className="flex flex-col gap-4">
        {reviewStage && (
             <div className="flex w-full items-center justify-center gap-2">
                <Button variant="outline" onClick={() => navigateMarked('prev')} disabled={currentMarkedReviewSet.indexOf(currentQuestion) === 0}>
                    <StepBack className="mr-2 h-4 w-4" />
                    Previous Marked
                </Button>
                 <Button variant="outline" onClick={() => navigateMarked('next')}>
                    Next Marked
                    <StepForward className="ml-2 h-4 w-4" />
                </Button>
             </div>
        )}
        <QuestionControls
          onNext={handleGoToNextQuestion}
          onPrev={() =>
            setCurrentQuestion((q) => {
              const newQ = Math.max(q - 1, 1);
              if (newQ !== q) {
                setAnswerStatus('unanswered');
                setIsRevealMode(false);
                setReviewStage(null);
              }
              return newQ;
            })
          }
          onGrade={handleFinishAttempt}
          onToggleCalculator={() => setIsCalculatorOpen((o) => !o)}
          isCalculatorOpen={isCalculatorOpen}
          isFirstQuestion={currentQuestion === 1 && !reviewStage}
          isLastQuestion={currentQuestion === currentSection.questionCount && !reviewStage}
          isInstaGrade={isInstaGrade}
          showCalculator={showCalculator}
          canAdvance={canAdvance}
        />
      </CardFooter>
    </Card>
  );

  return (
    <>
      <Script src="https://www.desmos.com/api/v1.11/calculator.js?apiKey=6a795c0a77cf41d7ae06d3184b721ab5" strategy="lazyOnload" />
      {isInstaGrade || isMockExam ? (
        <div className="mx-auto max-w-4xl">
          {mainContent}
          {isInstaGrade && (
            <div className="mt-4">
                {renderFeedback()}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">{mainContent}</div>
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
                  onQuestionSelect={(q) => {
                    setAnswerStatus('unanswered');
                    setIsRevealMode(false);
                    setReviewStage(null);
                    setCurrentQuestion(q);
                  }}
                />
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      <AlertDialog open={isConfirming} onOpenChange={setIsConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Are you sure you want to finish this section?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isMockExam && currentSectionIndex < examSections.length - 1
                ? 'You cannot return to this section. You will proceed to the next section.'
                : 'Any unanswered questions will be marked as incorrect. You cannot return to this section once you finish.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmGrade}>
              {isMockExam && currentSectionIndex < examSections.length - 1
                ? 'Next Section'
                : 'Finish & Grade'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

       <AlertDialog open={showReviewPrompt} onOpenChange={setShowReviewPrompt}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Review Marked Questions?</AlertDialogTitle>
            <AlertDialogDescription>
              You have {reviewStage === 'dits' ? ditQuestionNumbers.length : dashQuestionNumbers.length} question(s) marked with a '{reviewStage === 'dits' ? 'dit' : 'dash'}'. Would you like to review them now?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={skipReview}>
              Skip & Continue
            </AlertDialogCancel>
            <AlertDialogAction onClick={startReviewingMarked}>
              Review Marked Questions
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

    