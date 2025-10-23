'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { Test, TestSection, AnswerAttempt, TestSummaryData } from '@/app/lib/types';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import TestSummary from './test-summary';
import QuestionControls from './question-controls';
import { useAuth } from '@/contexts/auth-context';
import DesmosCalculator from './desmos-calculator';
import { useTests } from '@/hooks/use-tests';

// This is a placeholder for a real scoring curve.
// In a real app, this would come from a JSON file for the specific test.
const MOCK_SCORE_SCALE: Record<number, number> = {
    75: 36, 74: 35, 73: 34, 72: 33, 71: 32, 70: 32, 69: 31, 68: 30, 67: 29, 66: 28, 65: 27, 64: 26, 63: 26, 62: 25, 61: 25, 60: 24, 59: 24, 58: 23, 57: 23, 56: 22, 55: 21, 54: 21, 53: 20, 52: 20, 51: 20, 50: 19, 49: 19, 48: 18, 47: 18, 46: 17, 45: 17, 44: 16, 43: 16, 42: 15, 41: 15, 40: 15, 39: 14, 38: 14, 37: 13, 36: 13, 35: 12, 34: 12, 33: 11, 32: 11, 31: 11, 30: 10, 29: 10, 28: 9, 27: 9, 26: 8, 25: 8, 24: 7, 23: 7, 22: 7, 21: 6, 20: 6, 19: 5, 18: 5, 17: 4, 16: 4, 15: 3, 14: 3, 13: 3, 12: 2, 11: 2, 10: 1, 9: 1, 8: 1, 7: 1, 6: 1, 5: 1, 4: 1, 3: 1, 2: 1, 1: 1, 0: 1
};

// Placeholder for answer keys. In a real app, this would be fetched from a secure source.
const MOCK_ANSWER_KEYS: Record<string, string[]> = {};

const generateAnswerKey = (length: number, choices: string[], evenChoices: string[]) => {
    return Array.from({ length }, (_, i) => {
      const questionNumber = i + 1;
      const isEven = questionNumber % 2 === 0;
      const currentChoices = isEven ? evenChoices : choices;
      return currentChoices[i % currentChoices.length];
    });
};

interface TestInProgressProps {
  test: Test;
  section: TestSection;
  onFinishTest: () => void;
  isInstaGrade: boolean;
  isMockExam?: boolean;
  examSections?: TestSection[];
}

export default function TestInProgress({ test, section, onFinishTest, isInstaGrade, isMockExam = false, examSections = [] }: TestInProgressProps) {
  const { user } = useAuth();
  const { tests } = useTests();
  const advanceTimerRef = useRef<NodeJS.Timeout | null>(null);

  const sectionsToTake = useMemo(() => isMockExam ? examSections : [section], [isMockExam, examSections, section]);

  // Generate answer keys and initial answers state using useMemo to prevent re-creation on every render
  const { answerKey, initialAnswers } = useMemo(() => {
    const fullAnswerKey: string[] = [];
    const initialAnswersSetup: AnswerAttempt[] = [];
    let qNum = 1;

    // Pre-populate mock answer keys if they don't exist
    for (const currentTest of tests) {
        for (const sec of currentTest.sections) {
            const keyId = `${currentTest.id}_${sec.id}`;
            if (!MOCK_ANSWER_KEYS[keyId]) {
                 const choices = sec.answerChoices.slice(0, sec.name === 'Math' ? 5 : 4);
                 const evenChoices = sec.name === 'Math' ? ['F', 'G', 'H', 'J', 'K'] : ['F', 'G', 'H', 'J'];
                 MOCK_ANSWER_KEYS[keyId] = generateAnswerKey(sec.questionCount, choices, evenChoices);
            }
        }
    }

    for (const sec of sectionsToTake) {
        const key = MOCK_ANSWER_KEYS[`${test.id}_${sec.id}`] || [];
        fullAnswerKey.push(...key);
        for (let i = 0; i < sec.questionCount; i++) {
            initialAnswersSetup.push({
                questionNumber: qNum++,
                crossedOutAnswers: [],
                isDit: false,
                isDash: false,
                timeSpent: 0,
                isFinal: false,
            });
        }
    }
    return { answerKey: fullAnswerKey, initialAnswers: initialAnswersSetup };
  }, [tests, sectionsToTake, test.id]);


  const [answers, setAnswers] = useState<AnswerAttempt[]>(initialAnswers);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [startTime] = useState(Date.now());
  const [questionStartTime, setQuestionStartTime] = useState(Date.now());
  const [isFinished, setIsFinished] = useState(false);
  const [summaryData, setSummaryData] = useState<Omit<TestSummaryData, 'id' | 'completedAt'>[] | null>(null);
  const [reviewQuestions, setReviewQuestions] = useState<number[]>([]);
  const [isReviewPhase, setIsReviewPhase] = useState(false);

  const totalQuestions = useMemo(() => {
    return sectionsToTake.reduce((sum, sec) => sum + sec.questionCount, 0);
  }, [sectionsToTake]);
  
  const questionList = useMemo(() => {
    if (isReviewPhase) {
      return reviewQuestions;
    }
    return Array.from({ length: totalQuestions }, (_, i) => i + 1);
  }, [isReviewPhase, reviewQuestions, totalQuestions]);
  
  const isLastQuestion = currentQuestionIndex === questionList.length - 1;
  const currentQuestion = useMemo(() => questionList[currentQuestionIndex], [questionList, currentQuestionIndex]);

  const currentSectionInfo = useMemo(() => {
    let questionTally = 0;
    for (const sec of sectionsToTake) {
      if (currentQuestion <= questionTally + sec.questionCount) {
        return {
          section: sec,
          questionNumberInSection: currentQuestion - questionTally,
        };
      }
      questionTally += sec.questionCount;
    }
    // Fallback, should not be reached
    return { section: sectionsToTake[0], questionNumberInSection: currentQuestion };
  }, [currentQuestion, sectionsToTake]);

  useEffect(() => {
    // This effect now only handles the cleanup of the timer.
    return () => {
      if (advanceTimerRef.current) {
        clearTimeout(advanceTimerRef.current);
      }
    }
  }, []);

  const recordTime = useCallback(() => {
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
  }, [currentQuestion, questionStartTime]);


  const handleAnswerChange = (questionNumber: number, newAnswer: Partial<AnswerAttempt>) => {
    const updatedAnswer = { ...answers[questionNumber - 1], ...newAnswer };
    if (isMockExam) {
        updatedAnswer.isFinal = false; // Never final in mock exam mode until submission
    }

    setAnswers((prev) =>
      prev.map((ans, i) =>
        i === questionNumber - 1 ? updatedAnswer : ans
      )
    );
  };
  
  const navigate = useCallback((newQuestionIndex: number) => {
    if (advanceTimerRef.current) {
        clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
    }
    if (newQuestionIndex >= 0 && newQuestionIndex < questionList.length) {
        recordTime();
        setCurrentQuestionIndex(newQuestionIndex);
    }
  }, [recordTime, questionList.length]);

  const handleNext = useCallback(() => {
    if (currentQuestionIndex < questionList.length - 1) {
      navigate(currentQuestionIndex + 1);
    }
  }, [currentQuestionIndex, navigate, questionList.length]);

  const handlePrev = () => {
    if (currentQuestionIndex > 0) {
      navigate(currentQuestionIndex - 1);
    }
  };

  const handleFinish = useCallback(() => {
    recordTime();
    
    const ditQuestions = answers
      .filter((a) => a.isDit && !a.isFinal)
      .map((a) => a.questionNumber);
    
    const dashQuestions = answers
      .filter((a) => a.isDash && !a.isFinal)
      .map((a) => a.questionNumber);

    const flaggedQuestions = [...ditQuestions, ...dashQuestions];
    
    if (flaggedQuestions.length > 0 && !isReviewPhase && !isMockExam) {
        setIsReviewPhase(true);
        // Set review order: DITs first, then DASHes
        const sortedReview = [
            ...ditQuestions.sort((a,b) => a - b), 
            ...dashQuestions.sort((a,b) => a - b)
        ];
        setReviewQuestions(sortedReview);
        setCurrentQuestionIndex(0);
    } else {
        answers.forEach(a => a.isFinal = true); // Lock all answers on final submission
        
        const summaries: Omit<TestSummaryData, 'id' | 'completedAt'>[] = [];
        let questionOffset = 0;

        for(const sec of sectionsToTake) {
            const sectionAnswers = answers.slice(questionOffset, questionOffset + sec.questionCount);
            const sectionAnswerKey = answerKey.slice(questionOffset, questionOffset + sec.questionCount);

            const correctCount = sectionAnswers.reduce((sum, ans, index) => {
                return sum + (ans.selectedAnswer === sectionAnswerKey[index] ? 1 : 0);
            }, 0);
            
            const totalTime = sectionAnswers.reduce((sum, ans) => sum + ans.timeSpent, 0);
            const scaledScore = MOCK_SCORE_SCALE[correctCount] ?? 1;

            summaries.push({
                test,
                sectionName: sec.name,
                answers: sectionAnswers,
                totalTime,
                rawScore: correctCount,
                scaledScore,
            });

            questionOffset += sec.questionCount;
        }

        setSummaryData(summaries);
        setIsFinished(true);
    }
  }, [recordTime, answers, isReviewPhase, sectionsToTake, answerKey, test, isMockExam]);
  
  const handleAutoAdvance = useCallback(() => {
    // Only auto-advance in insta-grade mode and if not on the last question
    if (isInstaGrade && !isLastQuestion) {
      if (advanceTimerRef.current) {
        clearTimeout(advanceTimerRef.current);
      }
      advanceTimerRef.current = setTimeout(() => {
        handleNext();
      }, 1000); // 1-second delay
    }
  }, [isInstaGrade, isLastQuestion, handleNext]);
  
  const currentAnswer = answers[currentQuestion - 1];

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        
        const isCorrectInInstaGrade = isInstaGrade && currentAnswer?.selectedAnswer === answerKey[currentQuestion - 1];

        // In insta-grade, "Enter" should not advance on incorrect answers.
        if(isInstaGrade && !isCorrectInInstaGrade && currentAnswer?.selectedAnswer){
            return;
        }

        if (isLastQuestion) {
          handleFinish();
        } else {
          handleNext();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleNext, handleFinish, isLastQuestion, isInstaGrade, currentAnswer, answerKey, currentQuestion]);

  if (!currentQuestion || !currentAnswer) {
    return <div>Loading test...</div>;
  }
  
  if (isFinished && summaryData) {
    return <TestSummary data={summaryData} onStartNewTest={onFinishTest} isMockExam={isMockExam} />;
  }

  const isMathSection = currentSectionInfo.section.name === 'Math';
  
  const finishButtonText = () => {
    const flaggedCount = answers.filter(a => (a.isDit || a.isDash) && !a.isFinal).length;
    if (isLastQuestion && flaggedCount > 0 && !isReviewPhase && !isMockExam) {
        return `Review ${flaggedCount} Flagged`;
    }
    return isMockExam ? 'Submit Full Exam' : 'Finish Section';
  }
  
  const canGoNext = isInstaGrade || !isMockExam || !!currentAnswer?.selectedAnswer;

  return (
    <div className="flex flex-col items-center min-h-screen bg-muted/40 py-8">
       <div className="w-full max-w-md p-8 space-y-8">
            <header className="text-center">
                <h1 className="text-xl font-bold font-headline">{test.title}</h1>
                <p className="text-sm text-muted-foreground">
                    {isReviewPhase ? 'Reviewing Flagged Questions' : `${isMockExam ? `Test ${test.testNumber}` : ''} - ${currentSectionInfo.section.name} Section`}
                </p>
            </header>

            <div className="flex items-center justify-between">
                <Button variant="outline" onClick={handlePrev} disabled={currentQuestionIndex === 0}>
                    <ArrowLeft className="mr-2 h-4 w-4" /> Previous
                </Button>
                <div className="text-center">
                    <p className="text-sm text-muted-foreground">Question</p>
                    <p className="text-4xl font-bold">{currentSectionInfo.questionNumberInSection}</p>
                </div>
                <Button variant="outline" onClick={handleNext} disabled={isLastQuestion || !canGoNext}>
                    Next <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
            </div>

            {currentAnswer && (
                 <QuestionControls 
                    key={currentQuestion}
                    questionNumber={currentQuestion}
                    section={currentSectionInfo.section}
                    answer={currentAnswer}
                    onAnswerChange={handleAnswerChange}
                    correctAnswer={isInstaGrade ? answerKey[currentQuestion - 1] : undefined}
                    onAdvance={handleAutoAdvance}
                    isReviewing={isReviewPhase}
                 />
            )}

            {isMathSection && (
                <div className="pt-4">
                    <DesmosCalculator />
                </div>
            )}

            {isLastQuestion ? (
              <Button onClick={handleFinish} size="lg" className="w-full">
                  <Check className="mr-2 h-4 w-4" /> {finishButtonText()}
              </Button>
            ) : (
              <div className="h-11" /> // Placeholder to prevent layout shift
            )}
        </div>
    </div>
  );
}
