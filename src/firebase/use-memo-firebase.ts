'use client';

import { useMemo, DependencyList } from 'react';

/**
 * A wrapper around React's useMemo that adds a `__memo` property to the result.
 * This is used by other hooks like `useCollection` and `useDoc` to ensure that
 * the Firestore query or reference has been properly memoized, preventing infinite loops.
 * @param factory The function to compute the value.
 * @param deps The dependency array.
 * @returns The memoized value with an added `__memo` property.
 */
export function useMemoFirebase<T>(factory: () => T, deps: DependencyList | undefined): T {
  const value = useMemo(factory, deps);
  if (value && typeof value === 'object') {
    // Attach a non-enumerable property to mark this object as memoized
    Object.defineProperty(value, '__memo', {
        value: true,
        writable: true, 
        enumerable: false, 
        configurable: true
    });
  }
  return value;
}
