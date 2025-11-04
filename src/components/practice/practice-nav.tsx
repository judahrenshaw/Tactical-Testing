
'use client';

import { Button } from '@/components/ui/button';

export function PracticeTestNav({ testId }: { testId: string }) {
  return (
    <div className="flex items-center justify-between p-4 bg-gray-100 border-b">
      <h1 className="text-lg font-bold">Practice Test: {testId}</h1>
      <div className="flex items-center gap-4">
        <span>Time Remaining: 00:00</span>
        <Button>Submit</Button>
      </div>
    </div>
  );
}
