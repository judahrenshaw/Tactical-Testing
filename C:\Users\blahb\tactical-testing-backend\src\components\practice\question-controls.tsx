'use client';

import type { AnswerAttempt } from '@/app/lib/types';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Circle, Minus } from 'lucide-react';

interface QuestionControlsProps {
  answer: AnswerAttempt;
  answerChoices: string[];
  correctAnswer: string;
  onAnswerChange: (newAnswer: Partial<AnswerAttempt>) => void;
  isInstaGrade?: boolean;
  onAdvance: () => void;
}

export default function QuestionControls({
  answer,
  answerChoices,
  correctAnswer,
  onAnswerChange,
  isInstaGrade = false,
  onAdvance,
}: QuestionControlsProps) {

  const handleAnswerSelect = (selected: string) => {
    // In InstaGrade mode, the first answer is final.
    if (isInstaGrade) {
      // If a 'firstAnswer' is already set, do nothing. This locks the question.
      if (answer.firstAnswer) {
        return;
      }
      
      // Set the 'firstAnswer' to lock it in. Also set isFinal.
      onAnswerChange({ selectedAnswer: selected, firstAnswer: selected, isFinal: true });
      
      // If the first answer is correct, auto-advance.
      if (selected === correctAnswer) {
        onAdvance();
      }

    } else {
      // In regular mode, just update the selected answer.
      onAnswerChange({ selectedAnswer: selected });
    }
  };

  const getButtonVariant = (choice: string) => {
    // InstaGrade logic: provides immediate feedback after the first answer.
    if (isInstaGrade && answer.firstAnswer) {
        const isCorrect = answer.firstAnswer === correctAnswer;
        const wasSelected = choice === answer.firstAnswer;
        const isTheCorrectAnswer = choice === correctAnswer;
    
        if (isCorrect && wasSelected) return 'success';
        if (!isCorrect && wasSelected) return 'destructive';
        if (!isCorrect && isTheCorrectAnswer) return 'success';
        
        return 'outline';
    }

    // Default/Mock Exam logic: just shows the currently selected answer.
    return answer.selectedAnswer === choice ? 'default' : 'outline';
  };

  const isButtonDisabled = (): boolean => {
    // In InstaGrade mode, if a first answer has been selected, disable all buttons.
    if (isInstaGrade && answer.firstAnswer) {
      return true;
    }
    return false;
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {answerChoices.map((choice) => (
          <Button
            key={choice}
            variant={getButtonVariant(choice)}
            size="lg"
            className="h-16 text-xl font-bold"
            onClick={() => handleAnswerSelect(choice)}
            disabled={isButtonDisabled()}
          >
            {choice}
          </Button>
        ))}
      </div>
      <div className="flex items-center justify-center gap-6 pt-4">
        <Button
          variant={answer.isDit ? 'secondary' : 'outline'}
          onClick={() => onAnswerChange({ isDit: !answer.isDit })}
          disabled={isButtonDisabled()}
        >
          <Circle className={cn('mr-2 h-4 w-4', answer.isDit && 'fill-current')} />
          DIT
        </Button>
        <Button
          variant={answer.isDash ? 'secondary' : 'outline'}
          onClick={() => onAnswerChange({ isDash: !answer.isDash })}
          disabled={isButtonDisabled()}
        >
          <Minus className="mr-2 h-4 w-4" />
          Dash
        </Button>
      </div>
    </div>
  );
}
