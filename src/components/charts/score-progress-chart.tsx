'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from 'recharts';
import {
  ChartContainer,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent
} from '@/components/ui/chart';
import { Checkbox } from '@/components/ui/checkbox';
import type { ScoreProgressData } from '@/app/lib/types';
import { useMemo, useState } from 'react';

const chartConfig = {
  English: {
    label: 'English',
    color: 'hsl(var(--chart-1))',
  },
  Math: {
    label: 'Math',
    color: 'hsl(var(--chart-2))',
  },
  Reading: {
    label: 'Reading',
    color: 'hsl(var(--chart-3))',
  },
  Science: {
    label: 'Science',
    color: 'hsl(var(--chart-4))',
  },
};

type SectionKey = keyof typeof chartConfig;

export function ScoreProgressChart({ data }: { data: ScoreProgressData }) {
  const [activeSections, setActiveSections] = useState<SectionKey[]>(['English', 'Math', 'Reading', 'Science']);

  const chartData = useMemo(() => {
    const allAttempts = data.sectionsProgress.flatMap(section => 
        section.trend.map(t => ({...t, section: section.section}))
    );
    const attemptMap = new Map<string, any>();
    allAttempts.forEach(attempt => {
        const date = new Date(attempt.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const entry = attemptMap.get(attempt.attemptId) || { name: date, attemptId: attempt.attemptId };
        entry[attempt.section] = attempt.scaled;
        attemptMap.set(attempt.attemptId, entry);
    });

    return Array.from(attemptMap.values()).sort((a,b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  }, [data]);

  const handleLegendChange = (section: SectionKey) => {
    setActiveSections(prev => 
        prev.includes(section)
            ? prev.filter(s => s !== section)
            : [...prev, section]
    );
  };

  return (
    <div className="space-y-4">
        <ChartContainer config={chartConfig} className="min-h-[200px] w-full">
        <LineChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
            dataKey="name"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            tickFormatter={(value) => value}
            />
            <YAxis
                domain={[10, 36]}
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
                    stroke={chartConfig[section].color}
                    strokeWidth={2}
                    dot={{
                        fill: chartConfig[section].color,
                    }}
                    activeDot={{
                        r: 6,
                    }}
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
