
'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import {
  ChartContainer,
  ChartTooltipContent,
} from '@/components/ui/chart';

const chartConfig = {
  composite: {
    label: 'Composite',
    color: 'hsl(var(--chart-1))',
  },
};

export interface CompositeScoreData {
    name: string;
    composite: number;
}

export function CompositeScoreChart({ data }: { data: CompositeScoreData[] }) {
  if (!data || data.length === 0) return null;

  const yAxisTicks = [1, 5, 10, 15, 20, 25, 30, 36];

  return (
    <ChartContainer config={chartConfig} className="min-h-[200px] w-full">
      <LineChart
        data={data}
        margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
      >
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis
          dataKey="name"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          tickFormatter={(value) => value.replace("Attempt ","")}
          interval={0}
        />
        <YAxis
          domain={[1, 36]}
          allowDecimals={false}
          ticks={yAxisTicks}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
        />
        <Tooltip content={<ChartTooltipContent />} />
        <Line
          dataKey="composite"
          type="monotone"
          stroke={chartConfig.composite.color}
          strokeWidth={2}
          dot={{ fill: chartConfig.composite.color }}
          activeDot={{ r: 6 }}
        />
      </LineChart>
    </ChartContainer>
  );
}
