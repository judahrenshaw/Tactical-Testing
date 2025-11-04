
'use client';

import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import { Button } from '@/components/ui/button';
import { PracticeTestNav } from './practice-nav';

interface DesmosCalculator {
  getState: () => any;
  setState: (state: any) => void;
}

interface DesmosWindow extends Window {
  Desmos?: {
    GraphingCalculator: new (
      element: HTMLElement,
      options?: any
    ) => DesmosCalculator;
  };
}

export function TestInProgress({ testId }: { testId: string }) {
  const calculatorRef = useRef<HTMLDivElement>(null);
  const desmosApiRef = useRef<DesmosCalculator | null>(null);
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);

  const toggleCalculator = () => {
    setIsCalculatorOpen(!isCalculatorOpen);
  };

  const handleCalculatorLoad = () => {
    const desmosWindow = window as DesmosWindow;
    if (desmosWindow.Desmos && calculatorRef.current) {
      const elt = calculatorRef.current;
      desmosApiRef.current = desmosWindow.Desmos.GraphingCalculator(elt);
    }
  };

  return (
    <>
      <Script
        src={`https://www.desmos.com/api/v1.11/calculator.js?apiKey=${process.env.NEXT_PUBLIC_DESMOS_API_KEY}`}
        strategy="lazyOnload"
        onLoad={handleCalculatorLoad}
      />
      <div className="flex h-screen flex-col">
        <PracticeTestNav testId={testId} />
        <div className="flex-1 overflow-hidden">
          <div className="flex h-full w-full flex-row">
            <div className="w-1/2 overflow-y-auto p-4">
              <p>Test in progress for {testId}</p>
            </div>
            <div className="w-1/2 border-l border-gray-200">
              <div className="flex h-full w-full flex-col">
                <div className="flex-1 overflow-y-auto p-4">
                  <p>Right side content</p>
                </div>
                {isCalculatorOpen && (
                  <div className="relative h-1/2 w-full border-t border-gray-200">
                    <div className="absolute inset-0" ref={calculatorRef}></div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="border-t border-gray-200 bg-gray-50 p-4">
          <Button onClick={toggleCalculator}>
            {isCalculatorOpen ? 'Close' : 'Open'} Calculator
          </Button>
        </div>
      </div>
    </>
  );
}
