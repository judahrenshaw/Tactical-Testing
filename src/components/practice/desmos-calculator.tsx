'use client';

import { useEffect, useRef } from 'react';

declare const Desmos: any;

export default function DesmosCalculator() {
  const calculatorRef = useRef(null);
  const desmosInstance = useRef<any>(null);

  useEffect(() => {
    if (calculatorRef.current && typeof Desmos !== 'undefined') {
      if (!desmosInstance.current) {
        desmosInstance.current = Desmos.GraphingCalculator(calculatorRef.current);
      }
    }

    return () => {
      if (desmosInstance.current) {
        desmosInstance.current.destroy();
        desmosInstance.current = null;
      }
    };
  }, []);

  return (
    <div className="w-full">
        <h3 className="font-headline text-lg mb-2">Calculator</h3>
        <div ref={calculatorRef} className="w-full h-96 rounded-md border"></div>
    </div>
  );
}
