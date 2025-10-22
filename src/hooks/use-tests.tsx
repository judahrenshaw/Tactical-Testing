'use client';
import { useTestsContext } from "@/contexts/tests-context";

export function useTests() {
  // This hook now acts as a simple wrapper around the context.
  // All logic is handled in the TestsProvider.
  return useTestsContext();
}
