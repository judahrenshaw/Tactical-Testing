'use client';

import { Bar, BarChart, CartesianGrid, XAxis, YAxis, Tooltip } from 'recharts';
import {
  ChartContainer,
  ChartTooltipContent,
} from '@/components/ui/chart';
import type { TimePerQuestionData } from '@/app/lib/types';

const chartConfig = {
  avgSec: {
    label: 'Your Average',
    color: 'hsl(var(--chart-1))',
  },
  idealSec: {
    label: 'Ideal Time',
    color: 'hsl(var(--chart-2))',
  },
};

export function TimePerQuestionChart({ data }: { data: TimePerQuestionData[] }) {
  return (
    <ChartContainer config={chartConfig} className="min-h-[200px] w-full">
      <BarChart data={data} accessibilityLayer margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="section"
          tickLine={false}
          tickMargin={10}
          axisLine={false}
        />
        <YAxis
            axisLine={false}
            tickLine={false}
            tickMargin={10}
            label={{ value: 'Seconds', angle: -90, position: 'insideLeft', offset: 10, style: { textAnchor: 'middle' } }}
        />
        <Tooltip
          cursor={false}
          content={<ChartTooltipContent indicator="dot" />}
        />
        <Bar
          dataKey="avgSec"
          name="Your Average"
          fill="var(--color-avgSec)"
          radius={4}
        />
        <Bar
          dataKey="idealSec"
          name="Ideal Time"
          fill="var(--color-idealSec)"
          radius={4}
        />
      </BarChart>
    </ChartContainer>
  );
}
