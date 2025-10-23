'use client';
import { useScaleChartsContext } from "@/contexts/scale-charts-context";

export function useScaleCharts() {
  // This hook now acts as a simple wrapper around the context.
  // All logic is handled in the ScaleChartsProvider.
  return useScaleChartsContext();
}
