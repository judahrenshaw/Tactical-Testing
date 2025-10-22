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
    const isOdd = questionNumber % 2 !== 0;
    if (sectionChoicesCount === 5) {
      return isOdd ? ['A', 'B', 'C', 'D', 'E'] : ['F', 'G', 'H', 'J', 'K'];
    }
    return isOdd ? ['A', 'B', 'C', 'D'] : ['F', 'G', 'H', 'J'];
  };

export default function QuestionControls({ section, answer, onAnswerChange, questionNumber, correctAnswer, onCorrectAnswer }: QuestionControlsProps) {
  const { answerChoices } = section;
  const [feedback, setFeedback] = useState<'correct' | 'incorrect' | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);

  useEffect(() => {
    // Reset feedback when question changes
    setFeedback(null);
    setSelectedChoice(answer.selectedAnswer || null);
  }, [questionNumber, answer.selectedAnswer]);


  const handleAnswerSelect = (choice: string) => {
    if (feedback === 'correct') return;

    onAnswerChange(questionNumber, {
        selectedAnswer: choice,
      });
    setSelectedChoice(choice);
    
    if(correctAnswer) {
        if(choice === correctAnswer) {
            setFeedback('correct');
            if (onCorrectAnswer) {
                onCorrectAnswer();
            }
        } else {
            setFeedback('incorrect');
        }
    }
  };

  const handleCrossOut = (e: React.MouseEvent, choiceToCross: string) => {
    e.preventDefault(); // Prevent context menu
    const newCrossedOut = answer.crossedOutAnswers.includes(choiceToCross)
      ? answer.crossedOutAnswers.filter((a) => a !== choiceToCross)
      : [...answer.crossedOutAnswers, choiceToCross];
    onAnswerChange(questionNumber, { crossedOutAnswers: newCrossedOut });
  };

  const toggleDit = () => {
    onAnswerChange(questionNumber, { isDit: !answer.isDit });
  };

  const toggleDash = () => {
    onAnswerChange(questionNumber, { isDash: !answer.isDash });
  };

  const choicesForQuestion = getAnswerChoicesForQuestion(questionNumber, answerChoices.length);

  const getButtonVariant = (choice: string) => {
    if (feedback === 'incorrect') {
      if (choice === correctAnswer) return 'success';
      if (choice === selectedChoice) return 'destructive';
    }
    if (feedback === 'correct' && choice === correctAnswer) {
      return 'success';
    }
    if (answer.selectedAnswer === choice) return 'secondary';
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
            disabled={feedback === 'incorrect'}
          >
            {choice}
            {answer.crossedOutAnswers.includes(choice) && (
              <span className="absolute block w-full h-1 bg-foreground rotate-[-20deg] scale-125" />
            )}
          </Button>
        ))}
      </div>
       <p className="text-center text-xs text-muted-foreground">Right-click an answer to cross it out.</p>
       {feedback === 'incorrect' && (
         <div className="text-center text-sm text-destructive font-semibold">
           Incorrect. The correct answer is highlighted in green.
         </div>
       )}
    </div>
  );
}
