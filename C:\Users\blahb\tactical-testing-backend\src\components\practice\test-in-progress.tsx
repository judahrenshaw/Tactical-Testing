'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { Test, TestSection, AnswerAttempt, TestSummaryData, ScaleMapping, ScaleChart } from '@/app/lib/types';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import TestSummary from './test-summary';
import QuestionControls from './question-controls';
import { useAuth } from '@/contexts/auth-context';
import DesmosCalculator from './desmos-calculator';
import { useAddMultipleAttempts } from '@/hooks/use-test-attempts';
import { useScaleCharts } from '@/hooks/use-scale-charts';
import { useToast } from '@/hooks/use-toast';

const getScaledScore = (rawScore: number, scaleChart: ScaleChart | undefined): number => {
    if (!scaleChart || scaleChart.scale.length === 0) return 1; // Default to lowest score if no chart
    // Find the closest raw score in the chart if exact match not found
    let closest = scaleChart.scale[0];
    for (const mapping of scaleChart.scale) {
        if (mapping.raw === rawScore) {
            return mapping.scaled;
        }
        if (Math.abs(mapping.raw - rawScore) < Math.abs(closest.raw - rawScore)) {
            closest = mapping;
        }
    }
    return closest.scaled;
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
  const { getChartForTest } = useScaleCharts();
  const advanceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const { toast } = useToast();
  
  const sectionsToTake = useMemo(() => isMockExam && examSections.length > 0 ? examSections : [section], [isMockExam, examSections, section]);

  const answerKey = useMemo(() => {
    return sectionsToTake.flatMap(sec => sec.answers || []);
  }, [sectionsToTake]);

  const initialAnswers = useMemo(() => {
    let qNum = 1;
    const answers = sectionsToTake.flatMap(sec => 
        Array.from({ length: sec.questionCount }, () => ({
            questionNumber: qNum++,
            crossedOutAnswers: [],
            isDit: false,
            isDash: false,
            timeSpent: 0,
            isFinal: false,
        }))
    );
    console.log('[TestInProgress] Initial Answers Array Created:', answers);
    return answers;
  }, [sectionsToTake]);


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
    // Fallback for single section mode
    return { section, questionNumberInSection: currentQuestion };
  }, [currentQuestion, section, sectionsToTake]);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) {
        clearTimeout(advanceTimerRef.current);
      }
    }
  }, []);

  const recordTime = useCallback(() => {
    const now = Date.now();
    const timeSpent = (now - questionStartTime) / 1000;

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
    console.log(`[TestInProgress] handleAnswerChange called for Q#${questionNumber} with payload:`, newAnswer);
    setAnswers((prev) => {
        const newAnswers = [...prev];
        const existingAnswer = newAnswers[questionNumber - 1];
        
        if (!existingAnswer) return prev;

        const updatedAnswer = { ...existingAnswer, ...newAnswer };

        // For insta-grade, lock in the first answer for scoring.
        if (isInstaGrade && 'selectedAnswer' in newAnswer && !existingAnswer.firstAnswer) {
            updatedAnswer.firstAnswer = newAnswer.selectedAnswer;
        }

        newAnswers[questionNumber - 1] = updatedAnswer;
        
        const firstAnswers = newAnswers.map(a => a.firstAnswer || null);
        const selectedAnswers = newAnswers.map(a => a.selectedAnswer || null);

        toast({
            title: `Answer Change (Q#${questionNumber})`,
            description: (
              <pre className="mt-2 w-[340px] rounded-md bg-slate-950 p-4">
                <code className="text-white text-xs">
                  {`firstAnswer: ${JSON.stringify(firstAnswers)}\nselectedAnswer: ${JSON.stringify(selectedAnswers)}`}
                </code>
              </pre>
            ),
        });

        console.log(`[TestInProgress] Answer for Q#${questionNumber} updated. Before:`, existingAnswer, 'After:', updatedAnswer);
        return newAnswers;
    });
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
    
    const firstAnswers = answers.map(a => a.firstAnswer || null);
    const selectedAnswers = answers.map(a => a.selectedAnswer || null);
    toast({
        title: `Final State for Scoring`,
        description: (
            <pre className="mt-2 w-[340px] rounded-md bg-slate-950 p-4">
            <code className="text-white text-xs">
                {`firstAnswer: ${JSON.stringify(firstAnswers)}\nselectedAnswer: ${JSON.stringify(selectedAnswers)}`}
            </code>
            </pre>
        ),
    });

    const ditQuestions = answers.filter((a) => a.isDit && !a.isFinal).map((a) => a.questionNumber);
    const dashQuestions = answers.filter((a) => a.isDash && !a.isFinal).map((a) => a.questionNumber);
    const flaggedQuestions = [...ditQuestions, ...dashQuestions];
    
    if (flaggedQuestions.length > 0 && !isReviewPhase) {
        setIsReviewPhase(true);
        const sortedReview = [...ditQuestions.sort((a,b) => a - b), ...dashQuestions.sort((a,b) => a - b)];
        setReviewQuestions(sortedReview);
        setCurrentQuestionIndex(0);
    } else {
        answers.forEach(a => a.isFinal = true);
        
        const summaries: Omit<TestSummaryData, 'id' | 'completedAt'>[] = [];
        let questionOffset = 0;

        for(const sec of sectionsToTake) {
            const sectionAnswers = answers.slice(questionOffset, questionOffset + sec.questionCount);
            const sectionAnswerKey = answerKey.slice(questionOffset, questionOffset + sec.questionCount);

            const correctCount = sectionAnswers.reduce((sum, ans, index) => {
                // For insta-grade, we score the 'firstAnswer'. For mock exams, the 'selectedAnswer'.
                const answerToScore = isInstaGrade ? ans.firstAnswer : ans.selectedAnswer;
                return sum + (answerToScore === sectionAnswerKey[index] ? 1 : 0);
            }, 0);
            
            const totalTime = sectionAnswers.reduce((sum, ans) => sum + ans.timeSpent, 0);
            
            const scaleChartForSection = getChartForTest(test, sec.name);
            const scaledScore = getScaledScore(correctCount, scaleChartForSection);

            summaries.push({
                test,
                sectionName: sec.name,
                answers: sectionAnswers,
                totalTime,
                rawScore: correctCount,
                scaledScore,
                isMockExam
            });

            questionOffset += sec.questionCount;
        }

        console.log('[TestInProgress] handleFinish called. Final answers array:', answers);
        console.log('[TestInProgress] Final summaries array created:', summaries);
        setSummaryData(summaries);
        setIsFinished(true);
    }
  }, [recordTime, answers, isReviewPhase, sectionsToTake, isMockExam, answerKey, test, getChartForTest, isInstaGrade, toast]);
  
  const handleAutoAdvance = useCallback(() => {
    if (isInstaGrade && !isLastQuestion) {
      if (advanceTimerRef.current) {
        clearTimeout(advanceTimerRef.current);
      }
      advanceTimerRef.current = setTimeout(() => {
        handleNext();
      }, 1000);
    }
  }, [isInstaGrade, isLastQuestion, handleNext]);
  
  const currentAnswer = answers[currentQuestion - 1];

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        
        const isCorrectInInstaGrade = isInstaGrade && currentAnswer?.firstAnswer === answerKey[currentQuestion - 1];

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

  if (!currentQuestion || !currentAnswer || !answerKey || answerKey.length === 0) {
    return <div>Loading test... If this persists, the answer key may be missing for this test.</div>;
  }
  
  if (isFinished && summaryData) {
    return <TestSummary data={summaryData} onStartNewTest={onFinishTest} isMockExam={isMockExam} />;
  }

  const isMathSection = currentSectionInfo.section.name === 'Math';
  
  const finishButtonText = () => {
    const flaggedCount = answers.filter(a => (a.isDit || a.isDash) && !a.isFinal).length;
    if (isLastQuestion && flaggedCount > 0 && !isReviewPhase) {
        return `Review ${flaggedCount} Flagged`;
    }
    return isMockExam ? 'Submit Full Exam' : 'Finish Section';
  }
  
  const canGoNext = !isInstaGrade || !!currentAnswer?.firstAnswer;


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
              <div className="h-11" />
            )}
        </div>
    </div>
  );
}

    