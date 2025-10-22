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
  const [feedback, setFeedback] = useState<'correct' | 'incorrect' | null>(null);
  const [localAnswer, setLocalAnswer] = useState<AnswerAttempt>(answer);

  useEffect(() => {
    // Reset local state when question changes
    setLocalAnswer(answer);
    setFeedback(null);
  }, [questionNumber, answer]);
  
  const isInstaGrade = !!correctAnswer;

  const handleStateChange = (newState: Partial<AnswerAttempt>) => {
    const updatedAnswer = { ...localAnswer, ...newState };
    setLocalAnswer(updatedAnswer);
    onAnswerChange(questionNumber, newState);
  }

  const handleAnswerSelect = (choice: string) => {
    if (isInstaGrade && feedback !== null) return;

    const newSelectedAnswer = localAnswer.selectedAnswer === choice ? undefined : choice;
    
    handleStateChange({ selectedAnswer: newSelectedAnswer });
    
    if(isInstaGrade && newSelectedAnswer) {
        if(newSelectedAnswer === correctAnswer) {
            setFeedback('correct');
            if (onCorrectAnswer) {
                onCorrectAnswer();
            }
        } else {
            setFeedback('incorrect');
        }
    } else {
        setFeedback(null);
    }
  };

  const handleCrossOut = (e: React.MouseEvent, choiceToCross: string) => {
    e.preventDefault(); 
    if (isInstaGrade && feedback !== null) return;

    const newCrossedOut = localAnswer.crossedOutAnswers.includes(choiceToCross)
      ? localAnswer.crossedOutAnswers.filter((a) => a !== choiceToCross)
      : [...localAnswer.crossedOutAnswers, choiceToCross];
    handleStateChange({ crossedOutAnswers: newCrossedOut });
  };

  const toggleDit = () => {
    handleStateChange({ isDit: !localAnswer.isDit, isDash: false });
  };

  const toggleDash = () => {
    handleStateChange({ isDash: !localAnswer.isDash, isDit: false });
  };

  const choicesForQuestion = getAnswerChoicesForQuestion(questionNumber, section.answerChoices.length);

  const getButtonVariant = (choice: string) => {
    if (!isInstaGrade || feedback === null) {
        return localAnswer.selectedAnswer === choice ? 'secondary' : 'outline';
    }
    if (choice === correctAnswer) return 'success';
    if (choice === localAnswer.selectedAnswer) return 'destructive';
    
    return 'outline';
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-center gap-2">
        <Button
            variant={localAnswer.isDit ? 'default' : 'outline'}
            size="lg"
            onClick={toggleDit}
            aria-pressed={localAnswer.isDit}
            className="w-24"
        >
            <Circle className={cn("h-5 w-5 mr-2", localAnswer.isDit ? "fill-current" : "")} />
            DIT
        </Button>
        <Button
            variant={localAnswer.isDash ? 'default' : 'outline'}
            size="lg"
            onClick={toggleDash}
            aria-pressed={localAnswer.isDash}
            className="w-24"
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
              localAnswer.crossedOutAnswers.includes(choice) && 'text-muted-foreground'
            )}
            onClick={() => handleAnswerSelect(choice)}
            onContextMenu={(e) => handleCrossOut(e, choice)}
            disabled={isInstaGrade && feedback !== null}
          >
            {choice}
            {localAnswer.crossedOutAnswers.includes(choice) && (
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
