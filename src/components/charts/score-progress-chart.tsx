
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
import { Checkbox } from '@/components/ui/checkbox';
import { useState } from 'react';

const chartConfig = {
  English: {
    label: 'English',
    color: 'hsl(var(--chart-1))',
  },
  Math: {
    label: 'Math',
    color: 'hsl(var(--chart-2))',
  },
  Science: {
    label: 'Science',
    color: 'hsl(var(--chart-3))',
  },
  Writing: {
    label: 'Writing',
    color: 'hsl(var(--chart-4))',
  },
  Reading: {
    label: 'Reading',
    color: 'hsl(var(--chart-5))',
  },
};

type SectionKey = keyof typeof chartConfig;

export interface SectionScoresData {
    name: string; // "Attempt 1", "Attempt 2", etc.
    English?: number;
    Math?: number;
    Reading?: number;
    Science?: number;
    Writing?: number;
}


export function ScoreProgressChart({ data }: { data: SectionScoresData[] }) {
  const [activeSections, setActiveSections] = useState<SectionKey[]>(['English', 'Math', 'Reading', 'Science']);

  if (!data || data.length === 0) return null;

  const handleLegendChange = (section: SectionKey) => {
    setActiveSections(prev => 
        prev.includes(section)
            ? prev.filter(s => s !== section)
            : [...prev, section]
    );
  };

  const yAxisTicks = [1, 5, 10, 15, 20, 25, 30, 36];

  return (
    <div className="space-y-4">
        <ChartContainer config={chartConfig} className="min-h-[200px] w-full">
        <LineChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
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
            {activeSections.map((section) => (
                <Line
                    key={section}
                    dataKey={section}
                    type="monotone"
                    stroke={chartConfig[section as SectionKey]?.color || '#000'}
                    strokeWidth={2}
                    dot={{
                        fill: chartConfig[section as SectionKey]?.color || '#000',
                    }}
                    activeDot={{
                        r: 6,
                    }}
                    connectNulls
                />
            ))}
        </LineChart>
        </ChartContainer>
         <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            {Object.entries(chartConfig).map(([section, config]) => (
                <div key={section} className="flex items-center gap-2 text-sm">
                    <Checkbox
                        id={section}
                        checked={activeSections.includes(section as SectionKey)}
                        onCheckedChange={() => handleLegendChange(section as SectionKey)}
                        style={{ color: config.color }}
                        className="data-[state=checked]:bg-transparent data-[state=checked]:border-current"
                    />
                     <div className="w-3 h-3 rounded-full" style={{backgroundColor: config.color }} />
                    <label htmlFor={section}>{config.label}</label>
                </div>
            ))}
        </div>
    </div>
  );
}
