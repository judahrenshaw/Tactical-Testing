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
  onCorrectAnswer?: () => void;
}

const getAnswerChoicesForQuestion = (questionNumber: number, sectionChoicesCount: number): string[] => {
    const isEven = questionNumber % 2 === 0;
    if (sectionChoicesCount === 5) {
      // For Math section
      return isEven ? ['F', 'G', 'H', 'J', 'K'] : ['A', 'B', 'C', 'D', 'E'];
    }
    // For English, Reading, Science sections
    return isEven ? ['F', 'G', 'H', 'J'] : ['A', 'B', 'C', 'D'];
  };

export default function QuestionControls({ section, answer, onAnswerChange, questionNumber, correctAnswer, onCorrectAnswer }: QuestionControlsProps) {
  const isInstaGrade = !!correctAnswer;

  const handleStateChange = (newState: Partial<AnswerAttempt>) => {
    onAnswerChange(questionNumber, { ...answer, ...newState });
  }

  const handleAnswerSelect = (choice: string) => {
    if (answer.selectedAnswer) return; // Lock answer after first selection

    const isCorrect = choice === correctAnswer;
    
    // Create the new answer state
    const newAnswerState: Partial<AnswerAttempt> = {
      selectedAnswer: choice
    };
    
    // Call the parent handler
    onAnswerChange(questionNumber, newAnswerState);
    
    // If insta-grading, call the callback to advance
    if (isInstaGrade && isCorrect && onCorrectAnswer) {
      onCorrectAnswer();
    }
  };

  const handleCrossOut = (e: React.MouseEvent, choiceToCross: string) => {
    e.preventDefault(); 
    if (answer.selectedAnswer) return;

    const newCrossedOut = answer.crossedOutAnswers.includes(choiceToCross)
      ? answer.crossedOutAnswers.filter((a) => a !== choiceToCross)
      : [...answer.crossedOutAnswers, choiceToCross];
    handleStateChange({ crossedOutAnswers: newCrossedOut });
  };

  const toggleDit = () => {
    if (answer.selectedAnswer) return;
    handleStateChange({ isDit: !answer.isDit, isDash: false });
  };

  const toggleDash = () => {
    if (answer.selectedAnswer) return;
    handleStateChange({ isDash: !answer.isDash, isDit: false });
  };
  
  const choicesForQuestion = getAnswerChoicesForQuestion(questionNumber, section.answerChoices.length);

  // Deriving feedback and answered status directly from props
  const isAnswered = !!answer.selectedAnswer;
  const feedback = isAnswered
    ? answer.selectedAnswer === correctAnswer ? 'correct' : 'incorrect'
    : null;

  const getButtonVariant = (choice: string) => {
    if (feedback === null) {
        return answer.selectedAnswer === choice ? 'secondary' : 'outline';
    }
    if (choice === correctAnswer) return 'success';
    if (choice === answer.selectedAnswer) return 'destructive';
    
    return 'outline';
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
            disabled={isAnswered}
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
            disabled={isAnswered}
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
              !isAnswered && 'hover:bg-muted hover:text-foreground',
              answer.crossedOutAnswers.includes(choice) && 'text-muted-foreground'
            )}
            onClick={() => handleAnswerSelect(choice)}
            onContextMenu={(e) => handleCrossOut(e, choice)}
            disabled={isAnswered}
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
          <span className="text-green-600">Correct!</span>
        )}
        {feedback === 'incorrect' && (
           <span className="text-destructive">Incorrect</span>
        )}
       </div>
    </div>
  );
}
