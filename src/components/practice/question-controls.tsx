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
      // For Math section
      return isOdd ? ['A', 'B', 'C', 'D', 'E'] : ['F', 'G', 'H', 'J', 'K'];
    }
    // For English, Reading, Science sections
    return isOdd ? ['A', 'B', 'C', 'D'] : ['F', 'G', 'H', 'J'];
  };

export default function QuestionControls({ section, answer, onAnswerChange, questionNumber, correctAnswer, onCorrectAnswer }: QuestionControlsProps) {
  const [feedback, setFeedback] = useState<'correct' | 'incorrect' | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<string | undefined>(undefined);

  const isInstaGrade = !!correctAnswer;

  // This effect resets the state ONLY when the question number changes.
  useEffect(() => {
    setFeedback(null);
    setSelectedChoice(answer.selectedAnswer);
  }, [questionNumber, answer.selectedAnswer]);


  const handleAnswerSelect = (choice: string) => {
    // Don't allow changes if the correct answer has already been selected and acknowledged.
    if (isInstaGrade && feedback === 'correct') return;

    const newSelectedAnswer = selectedChoice === choice ? undefined : choice;
    setSelectedChoice(newSelectedAnswer); // Update local state immediately for responsiveness.
    
    // Update the parent component's state.
    onAnswerChange(questionNumber, {
        selectedAnswer: newSelectedAnswer,
    });
    
    // Provide instant feedback if in Insta-Grade mode.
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
        // If the answer is deselected, clear feedback.
        setFeedback(null);
    }
  };

  const handleCrossOut = (e: React.MouseEvent, choiceToCross: string) => {
    e.preventDefault(); // Prevent context menu
    if (isInstaGrade && feedback !== null) return;

    const newCrossedOut = answer.crossedOutAnswers.includes(choiceToCross)
      ? answer.crossedOutAnswers.filter((a) => a !== choiceToCross)
      : [...answer.crossedOutAnswers, choiceToCross];
    onAnswerChange(questionNumber, { crossedOutAnswers: newCrossedOut });
  };

  const toggleDit = () => {
    onAnswerChange(questionNumber, { isDit: !answer.isDit, isDash: false });
  };

  const toggleDash = () => {
    onAnswerChange(questionNumber, { isDash: !answer.isDash, isDit: false });
  };

  const choicesForQuestion = getAnswerChoicesForQuestion(questionNumber, section.answerChoices.length);

  const getButtonVariant = (choice: string) => {
    if (!isInstaGrade || feedback === null) {
        return selectedChoice === choice ? 'secondary' : 'outline';
    }

    // When feedback is active
    if (choice === correctAnswer) return 'success';
    if (choice === selectedChoice) return 'destructive';
    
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
            disabled={isInstaGrade && feedback === 'correct'}
          >
            {choice}
            {answer.crossedOutAnswers.includes(choice) && (
              <span className="absolute block w-full h-1 bg-foreground rotate-[-20deg] scale-125" />
            )}
          </Button>
        ))}
      </div>
       <p className="text-center text-xs text-muted-foreground">Right-click an answer to cross it out.</p>
       {feedback === 'correct' && (
         <div className="text-center text-sm text-green-600 font-semibold h-5">
           Correct!
         </div>
       )}
       {/* Empty div to prevent layout shift when no feedback is shown */}
       {!feedback && <div className="h-5" />}
    </div>
  );
}
