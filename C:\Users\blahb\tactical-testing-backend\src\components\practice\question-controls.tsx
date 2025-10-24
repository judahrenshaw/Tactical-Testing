'use client';

import { cn } from '@/lib/utils';
import type { AnswerAttempt, TestSection } from '@/app/lib/types';
import { Button } from '@/components/ui/button';
import { Minus, Circle } from 'lucide-react';

interface QuestionControlsProps {
  section: TestSection;
  answer: AnswerAttempt;
  onAnswerChange: (questionNumber: number, newAnswer: Partial<AnswerAttempt>) => void;
  onAnswerSelect: (choice: string) => void;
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

export default function QuestionControls({ section, answer, onAnswerChange, onAnswerSelect, questionNumber, correctAnswer, onAdvance, isReviewing }: QuestionControlsProps) {
  const isInstaGrade = !!correctAnswer;
  
  // In Insta-Grade, feedback is based on the locked-in firstAnswer.
  const isAnsweredForFeedback = isInstaGrade && answer.firstAnswer;

  const feedback = isAnsweredForFeedback
    ? answer.firstAnswer === correctAnswer ? 'correct' : 'incorrect'
    : null;

  const handleAnswerSelect = (choice: string) => {
    // This function will now be called by the parent to show the toast
    onAnswerSelect(choice);

    // Prevent selecting an answer if DIT/DASH is active, unless in review mode.
    if ((answer.isDit || answer.isDash) && !isReviewing) return;

    if (isInstaGrade) {
        // If feedback is already 'correct' (based on firstAnswer), don't allow changes that affect score.
        // The parent will handle the state, but we can prevent auto-advance.
        if (feedback === 'correct') {
            onAnswerChange(questionNumber, { selectedAnswer: choice }); // Allow visual change
            return;
        };

        // Send the latest selection up to the parent.
        onAnswerChange(questionNumber, { 
            selectedAnswer: choice,
        });
    
        const isFirstAnswerCorrect = (answer.firstAnswer || choice) === correctAnswer;
        
        // Auto-advance only if the FIRST answer was correct.
        if (isFirstAnswerCorrect) {
          onAdvance();
        }
    } else {
        // Mock exam mode - just select the answer, don't mark as final.
        onAnswerChange(questionNumber, { selectedAnswer: choice });
    }
  };

  const handleCrossOut = (e: React.MouseEvent, choiceToCross: string) => {
    e.preventDefault(); 
    if (feedback === 'correct') return;

    const newCrossedOut = answer.crossedOutAnswers.includes(choiceToCross)
      ? answer.crossedOutAnswers.filter((a) => a !== choiceToCross)
      : [...answer.crossedOutAnswers, choiceToCross];
    onAnswerChange(questionNumber, { crossedOutAnswers: newCrossedOut });
  };

  const toggleDit = () => {
    if (feedback === 'correct') return;
    // Prevent setting DIT if an answer is already selected, unless in review mode.
    if (answer.selectedAnswer && !isReviewing) return;
    onAnswerChange(questionNumber, { isDit: !answer.isDit, isDash: false });
  };

  const toggleDash = () => {
    if (feedback === 'correct') return;
    // Prevent setting DASH if an answer is already selected, unless in review mode.
    if (answer.selectedAnswer && !isReviewing) return;
    onAnswerChange(questionNumber, { isDash: !answer.isDash, isDit: false });
  };
  
  const choicesForQuestion = getAnswerChoicesForQuestion(questionNumber, section.answerChoices.length);

  const getButtonVariant = (choice: string) => {
    // No first answer submitted yet, base style on the live selectedAnswer
    if (feedback === null) { 
        return answer.selectedAnswer === choice ? 'secondary' : 'outline';
    }
    // A first answer has been submitted, base feedback on that.
    // If the correct answer was the first choice, make it green.
    if (choice === correctAnswer && feedback === 'correct') return 'success';
    // If the user has selected a new choice that is wrong, but their first was also wrong, show red.
    if (choice === answer.selectedAnswer && feedback === 'incorrect') return 'destructive';
    // Always highlight the correct answer in green after a first choice is made.
    if (choice === correctAnswer) return 'success';
    
    // For any other button that wasn't selected.
    return 'outline';
  }

  // Disable buttons only if the first answer was correct.
  const isButtonDisabled = () => {
    return feedback === 'correct';
  }

  const isFlagButtonDisabled = () => {
      if (feedback === 'correct') return true;
      // In review mode, flags can be toggled even with an answer.
      // In normal mode, if an answer is selected, flags can't be changed.
      if (answer.firstAnswer && !isReviewing) return true;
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
           <span className="text-destructive">Incorrect. The correct answer is shown in green.</span>
        )}
       </div>
    </div>
  );
}
