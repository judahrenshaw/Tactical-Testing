'use client';

import { cn } from '@/lib/utils';
import type { AnswerAttempt, TestSection } from '@/app/lib/types';
import { Button } from '@/components/ui/button';
import { Minus, Circle } from 'lucide-react';

interface AnswerSheetProps {
  section: TestSection;
  answers: AnswerAttempt[];
  onAnswerChange: (questionNumber: number, newAnswer: Partial<AnswerAttempt>) => void;
  currentQuestion: number;
}

const getAnswerChoicesForQuestion = (questionNumber: number, sectionChoicesCount: number): string[] => {
    const isOdd = questionNumber % 2 !== 0;
    if (sectionChoicesCount === 5) {
      return isOdd ? ['A', 'B', 'C', 'D', 'E'] : ['F', 'G', 'H', 'J', 'K'];
    }
    // Default to 4 choices
    return isOdd ? ['A', 'B', 'C', 'D'] : ['F', 'G', 'H', 'J'];
  };

export default function AnswerSheet({ section, answers, onAnswerChange, currentQuestion }: AnswerSheetProps) {
  const { questionCount, answerChoices } = section;

  const handleAnswerSelect = (questionNumber: number, answer: string) => {
    const existing = answers[questionNumber - 1];
    onAnswerChange(questionNumber, {
      selectedAnswer: existing.selectedAnswer === answer ? undefined : answer,
    });
  };

  const handleCrossOut = (e: React.MouseEvent, questionNumber: number, answer: string) => {
    e.preventDefault(); // Prevent context menu
    const existing = answers[questionNumber - 1];
    const newCrossedOut = existing.crossedOutAnswers.includes(answer)
      ? existing.crossedOutAnswers.filter((a) => a !== answer)
      : [...existing.crossedOutAnswers, answer];
    onAnswerChange(questionNumber, { crossedOutAnswers: newCrossedOut });
  };

  const toggleDit = (questionNumber: number) => {
    const existing = answers[questionNumber - 1];
    onAnswerChange(questionNumber, { isDit: !existing.isDit });
  };

  const toggleDash = (questionNumber: number) => {
    const existing = answers[questionNumber - 1];
    onAnswerChange(questionNumber, { isDash: !existing.isDash });
  };

  return (
    <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: questionCount }, (_, i) => i + 1).map((qNum) => {
        const answer = answers[qNum - 1];
        if (!answer) return null;

        const isCurrent = qNum === currentQuestion;
        const choicesForQuestion = getAnswerChoicesForQuestion(qNum, answerChoices.length);

        return (
          <div key={qNum} id={`question-${qNum}`} className={cn("flex items-center gap-3 rounded-lg p-2 transition-colors", isCurrent && "bg-accent")}>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium w-6 text-center">{qNum}</span>
              <div className="flex items-center gap-1">
                 <Button
                    variant={answer.isDit ? 'default' : 'ghost'}
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => toggleDit(qNum)}
                    aria-pressed={answer.isDit}
                >
                    <Circle className={cn("h-4 w-4", answer.isDit ? "fill-current" : "")} />
                    <span className="sr-only">Mark for review</span>
                </Button>
                <Button
                    variant={answer.isDash ? 'default' : 'ghost'}
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => toggleDash(qNum)}
                    aria-pressed={answer.isDash}
                >
                    <Minus className="h-4 w-4" />
                    <span className="sr-only">Mark as guessed</span>
                </Button>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {choicesForQuestion.map((choice) => (
                <Button
                  key={choice}
                  variant={answer.selectedAnswer === choice ? 'secondary' : 'outline'}
                  size="icon"
                  className={cn(
                    'h-8 w-8 relative',
                    answer.crossedOutAnswers.includes(choice) && 'text-muted-foreground'
                  )}
                  onClick={() => handleAnswerSelect(qNum, choice)}
                  onContextMenu={(e) => handleCrossOut(e, qNum, choice)}
                >
                  {choice}
                  {answer.crossedOutAnswers.includes(choice) && (
                    <span className="absolute block w-full h-0.5 bg-foreground rotate-[-20deg] scale-110" />
                  )}
                </Button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
