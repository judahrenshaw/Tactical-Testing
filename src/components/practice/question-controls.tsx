'use client';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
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
  onReset: () => void;
  onGrade: () => void;
  onToggleCalculator: () => void;
  isCalculatorOpen: boolean;
  isFirstQuestion: boolean;
  isLastQuestion: boolean;
  isInstaGrade: boolean;
  showCalculator: boolean;
}

export default function QuestionControls({
  onNext,
  onPrev,
  onGrade,
  onReset,
  onToggleCalculator,
  isCalculatorOpen,
  isFirstQuestion,
  isLastQuestion,
  isInstaGrade,
  showCalculator,
}: QuestionControlsProps) {
  return (
    <div className="flex items-center justify-between gap-2">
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
              disabled={isLastQuestion}
            >
              <ChevronRight />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Next Question</TooltipContent>
        </Tooltip>
      </div>

      <div className="flex items-center gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" size="icon" onClick={onReset}>
              <RotateCcw />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Reset Answer</TooltipContent>
        </Tooltip>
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

      <Button
        onClick={onGrade}
        variant={isInstaGrade ? 'default' : 'destructive'}
        className="min-w-[120px]"
      >
        <CheckCircle className="mr-2" />
        {isInstaGrade ? 'Grade Section' : 'End Section'}
      </Button>
    </div>
  );
}
