'use client';

import { cn } from '@/lib/utils';
import type { AnswerAttempt, TestSection } from '@/app/lib/types';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '../ui/button';
import { Circle, Minus } from 'lucide-react';

interface AnswerGridProps {
  section: TestSection;
  answers: AnswerAttempt[];
  currentQuestion: number;
  onQuestionSelect: (questionNumber: number) => void;
}

export default function AnswerGrid({
  section,
  answers,
  currentQuestion,
  onQuestionSelect,
}: AnswerGridProps) {
  const { questionCount } = section;

  return (
    <ScrollArea className="h-[calc(100vh-12rem)]">
        <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-4 lg:grid-cols-5 gap-2 pr-4">
        {Array.from({ length: questionCount }, (_, i) => i + 1).map((qNum) => {
            const answer = answers[qNum - 1];
            if (!answer) return null;

            const isCurrent = qNum === currentQuestion;
            
            return (
            <Button
                key={qNum}
                variant={isCurrent ? "default" : answer.selectedAnswer ? "secondary" : "outline"}
                className="flex items-center justify-center aspect-square h-auto"
                onClick={() => onQuestionSelect(qNum)}
            >
                <div className="flex flex-col items-center">
                    <span className="font-bold">{qNum}</span>
                    <div className="flex items-center gap-1 text-xs h-3">
                        {answer.isDit && <Circle className="h-2 w-2 fill-current" />}
                        {answer.isDash && <Minus className="h-2 w-2" />}
                    </div>
                </div>
            </Button>
            );
        })}
        </div>
    </ScrollArea>
  );
}
