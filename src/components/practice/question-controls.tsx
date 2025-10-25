
'use client';
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  Calculator,
  X,
} from 'lucide-react';
import { Button } from '../ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface QuestionControlsProps {
  onNext: () => void;
  onPrev: () => void;
  onGrade: () => void;
  onToggleCalculator: () => void;
  isCalculatorOpen: boolean;
  isFirstQuestion: boolean;
  isLastQuestion: boolean;
  isInstaGrade: boolean;
  showCalculator: boolean;
  canAdvance: boolean;
}

export default function QuestionControls({
  onNext,
  onPrev,
  onGrade,
  onToggleCalculator,
  isCalculatorOpen,
  isFirstQuestion,
  isLastQuestion,
  isInstaGrade,
  showCalculator,
  canAdvance,
}: QuestionControlsProps) {
  return (
    <div className="flex w-full items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              onClick={onPrev}
              disabled={isFirstQuestion}
            >
              <ChevronLeft />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Previous Question</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              onClick={onNext}
              disabled={isLastQuestion || !canAdvance}
            >
              <ChevronRight />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Next Question</TooltipContent>
        </Tooltip>
      </div>

      <div className="flex items-center gap-2">
        {showCalculator && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="icon" onClick={onToggleCalculator}>
                {isCalculatorOpen ? <X/> : <Calculator />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{isCalculatorOpen ? 'Close' : 'Open'} Calculator</TooltipContent>
          </Tooltip>
        )}
      </div>

      {isLastQuestion ? (
         <Button
            onClick={onGrade}
            variant={'default'}
            className="min-w-[120px]"
        >
            <CheckCircle className="mr-2" />
            {isInstaGrade ? 'Submit' : 'Finish & Grade'}
        </Button>
      ) : !isInstaGrade && (
        <Button
            onClick={onGrade}
            variant={'destructive'}
            className="min-w-[200px]"
        >
            <CheckCircle className="mr-2" />
            End & Grade Section
        </Button>
      )}
    </div>
  );
}
