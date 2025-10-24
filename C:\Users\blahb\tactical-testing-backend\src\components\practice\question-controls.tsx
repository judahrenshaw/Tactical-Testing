'use client';

import { cn } from '@/lib/utils';
import type { AnswerAttempt, TestSection } from '@/app/lib/types';
import { Button } from '@/components/ui/button';
import { Minus, Circle } from 'lucide-react';
import { useState, useEffect } from 'react';

interface QuestionControlsProps {
  section: TestSection;
  answer: AnswerAttempt;
  onAnswerChange: (questionNumber: number, newAnswer: Partial<AnswerAttempt>) => void;
  questionNumber: number;
  correctAnswer?: string;
  onAdvance: () => void;
  isReviewing: boolean;
}

const getAnswerChoicesForQuestion = (questionNumber: number, sectionChoicesCount: number): string[] => {
    const isEven = questionNumber % 2 === 0;
    if (sectionChoicesCount === 5) {
      return isEven ? ['F', 'G', 'H', 'J', 'K'] : ['A', 'B', 'C', 'D', 'E'];
    }
    return isEven ? ['F', 'G', 'H', 'J'] : ['A', 'B', 'C', 'D'];
  };

export default function QuestionControls({ section, answer, onAnswerChange, questionNumber, correctAnswer, onAdvance, isReviewing }: QuestionControlsProps) {
  const isInstaGrade = !!correctAnswer;
  
  // In Insta-Grade, an answer is considered "final" for feedback purposes, but not locked.
  const isAnsweredForFeedback = isInstaGrade && answer.selectedAnswer;

  const feedback = isAnsweredForFeedback
    ? answer.firstAnswer === correctAnswer ? 'correct' : 'incorrect'
    : null;

  const handleAnswerSelect = (choice: string) => {
    // Prevent selecting an answer if DIT/DASH is active, unless in review mode.
    if ((answer.isDit || answer.isDash) && !isReviewing) return;

    if (isInstaGrade) {
        // If an answer is already selected in insta-grade, do nothing.
        if (answer.selectedAnswer) return;

        const isDitOrDash = answer.isDit || answer.isDash;

        // If it's a DIT/DASH question, just select the answer first without making it final.
        if (isDitOrDash && !isReviewing) {
            onAnswerChange(questionNumber, { selectedAnswer: choice, firstAnswer: choice });
            return; // Wait for user to hit Enter/Next to confirm.
        }
    
        const isCorrect = choice === correctAnswer;
        
        // In insta-grade, we mark the answer as "final" to trigger feedback.
        onAnswerChange(questionNumber, { 
            selectedAnswer: choice, 
            firstAnswer: choice,
            isFinal: true 
        });
        
        // Auto-advance only if correct.
        if (isCorrect) {
          onAdvance();
        }
    } else {
        // Mock exam mode - just select the answer, don't mark as final.
        onAnswerChange(questionNumber, { selectedAnswer: choice });
    }
  };

  const handleCrossOut = (e: React.MouseEvent, choiceToCross: string) => {
    e.preventDefault(); 
    if (isInstaGrade && answer.selectedAnswer) return;

    const newCrossedOut = answer.crossedOutAnswers.includes(choiceToCross)
      ? answer.crossedOutAnswers.filter((a) => a !== choiceToCross)
      : [...answer.crossedOutAnswers, choiceToCross];
    onAnswerChange(questionNumber, { crossedOutAnswers: newCrossedOut });
  };

  const toggleDit = () => {
    if (isInstaGrade && answer.selectedAnswer) return;
    // Prevent setting DIT if an answer is already selected, unless in review mode.
    if (answer.selectedAnswer && !isReviewing) return;
    onAnswerChange(questionNumber, { isDit: !answer.isDit, isDash: false });
  };

  const toggleDash = () => {
    if (isInstaGrade && answer.selectedAnswer) return;
    // Prevent setting DASH if an answer is already selected, unless in review mode.
    if (answer.selectedAnswer && !isReviewing) return;
    onAnswerChange(questionNumber, { isDash: !answer.isDash, isDit: false });
  };
  
  const choicesForQuestion = getAnswerChoicesForQuestion(questionNumber, section.answerChoices.length);

  const getButtonVariant = (choice: string) => {
    if (!isAnsweredForFeedback) {
        return answer.selectedAnswer === choice ? 'secondary' : 'outline';
    }
    if (choice === correctAnswer) return 'success';
    if (choice === answer.selectedAnswer) return 'destructive';
    
    return 'outline';
  }

  // New disabling logic variables
  const isAnswerFlagSet = answer.isDit || answer.isDash;
  const isAnswerSelected = !!answer.selectedAnswer;

  const isButtonDisabled = () => {
    // In Insta-Grade, disable if an answer has already been selected.
    if (isInstaGrade && isAnswerSelected) {
        return true;
    }
    // In normal mode, disable if a flag is set and we are not reviewing.
    if (isAnswerFlagSet && !isReviewing) return true;
    
    // In Mock-Exam, buttons are never disabled (unless the above condition is met).
    return false;
  }

  const isFlagButtonDisabled = () => {
      if (isInstaGrade && isAnswerSelected) return true;
      if (isAnswerSelected && !isReviewing) return true;
      return false;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-center gap-2">
        <Button
            variant={answer.isDit ? 'default' : 'outline'}
            size="lg"
            onClick={toggleDit}
            aria-pressed={answer.isDit}
            className="w-24"
            disabled={isFlagButtonDisabled()}
        >
            <Circle className={cn("h-5 w-5 mr-2", answer.isDit ? "fill-current" : "")} />
            DIT
        </Button>
        <Button
            variant={answer.isDash ? 'default' : 'outline'}
            size="lg"
            onClick={toggleDash}
            aria-pressed={answer.isDash}
            className="w-24"
            disabled={isFlagButtonDisabled()}
        >
            <Minus className="h-5 w-5 mr-2" />
            DASH
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {choicesForQuestion.map((choice) => (
          <Button
            key={choice}
            variant={getButtonVariant(choice) as any}
            className={cn(
              'h-16 text-xl relative',
              answer.crossedOutAnswers.includes(choice) && 'text-muted-foreground'
            )}
            onClick={() => handleAnswerSelect(choice)}
            onContextMenu={(e) => handleCrossOut(e, choice)}
            disabled={isButtonDisabled()}
          >
            {choice}
            {answer.crossedOutAnswers.includes(choice) && (
              <span className="absolute block w-full h-1 bg-foreground rotate-[-20deg] scale-125" />
            )}
          </Button>
        ))}
      </div>
       <p className="text-center text-xs text-muted-foreground">Right-click an answer to cross it out.</p>
       <div className="h-5 text-center text-sm font-semibold">
        {feedback === 'correct' && (
          <span className="text-green-600">Correct! Moving to next question...</span>
        )}
        {feedback === 'incorrect' && (
           <span className="text-destructive">Incorrect. Try again or click Next.</span>
        )}
       </div>
    </div>
  );
}
