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
import type { ScoreProgressData, SectionProgress } from '@/app/lib/types';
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
  Writing: {
    label: 'Writing',
    color: 'hsl(var(--chart-5))',
  },
};

type SectionKey = keyof typeof chartConfig;

export function ScoreProgressChart({ data }: { data: ScoreProgressData }) {
  const [activeSections, setActiveSections] = useState<SectionKey[]>(['English', 'Math', 'Reading', 'Science', 'Writing']);

  const chartData = useMemo(() => {
    // 1. Group attempts by testId to identify unique test sessions
    const attemptsByTestId: Record<string, SectionProgress[]> = {};
    data.sectionsProgress.forEach(sectionProgress => {
      sectionProgress.trend.forEach(trend => {
        if (!attemptsByTestId[trend.testId]) {
          attemptsByTestId[trend.testId] = [];
        }
        // Ensure we don't add duplicate section data if it somehow exists
        if (!attemptsByTestId[trend.testId].some(sp => sp.section === sectionProgress.section)) {
          attemptsByTestId[trend.testId].push(sectionProgress);
        }
      });
    });

    // 2. Sort these unique test sessions by date to establish an order (1st, 2nd, 3rd)
    const sortedTestIds = Object.keys(attemptsByTestId).sort((a, b) => {
      const dateA = new Date(attemptsByTestId[a][0].trend[0].at).getTime();
      const dateB = new Date(attemptsByTestId[b][0].trend[0].at).getTime();
      return dateA - dateB;
    });

    // 3. Create the chart data points (one for each attempt number)
    const formattedData: any[] = [];
    sortedTestIds.forEach((testId, index) => {
      const attemptNumber = index + 1;
      const point: any = { name: `Attempt ${attemptNumber}` };
      
      const sectionsInThisTest = attemptsByTestId[testId];
      sectionsInThisTest.forEach(sectionProgress => {
        const trendForTest = sectionProgress.trend.find(t => t.testId === testId);
        if (trendForTest) {
          point[sectionProgress.section] = trendForTest.scaled;
        }
      });
      formattedData.push(point);
    });

    return formattedData;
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
            tickFormatter={(value) => value.replace("Attempt ","")}
            />
            <YAxis
                domain={[1, 36]}
                allowDecimals={false}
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
                    connectNulls // This will connect points even if an attempt is missing a section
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
