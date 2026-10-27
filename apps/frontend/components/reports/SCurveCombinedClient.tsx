'use client';

import { useState } from 'react';
import { SCurveChart } from './SCurveChart';
import { TimeScheduleClient } from '@/components/schedule/TimeScheduleClient';
import type { SCurveData } from '@/app/actions/analytics';
import type { ScheduleData } from '@/lib/scurve/build-schedule';
import { LineChart, Calendar } from 'lucide-react';

interface Props {
  scurveData: SCurveData;
  scheduleData: ScheduleData;
  projectName: string;
  defaultTab?: 'chart' | 'schedule';
}

type Tab = 'chart' | 'schedule';

export function SCurveCombinedClient({
  scurveData,
  scheduleData,
  projectName,
  defaultTab = 'chart',
}: Props) {
  const [tab, setTab] = useState<Tab>(defaultTab);

  return (
    <div className="space-y-4">
      {/* Tab switcher */}
      <div className="flex items-center gap-2 border-b print:hidden">
        <button
          type="button"
          onClick={() => setTab('chart')}
          className={
            'px-4 py-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ' +
            (tab === 'chart'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground')
          }
        >
          <LineChart className="h-4 w-4" />
          Kurva S
        </button>
        <button
          type="button"
          onClick={() => setTab('schedule')}
          className={
            'px-4 py-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ' +
            (tab === 'schedule'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground')
          }
        >
          <Calendar className="h-4 w-4" />
          Time Schedule
          <span className="text-[10px] tabular-nums rounded-full bg-muted px-1.5 py-0.5">
            {scheduleData.rows.length}
          </span>
        </button>
      </div>

      {/* Content */}
      {tab === 'chart' && (
        <div className="rounded-lg border bg-white p-4">
          <SCurveChart data={scurveData} />
        </div>
      )}

      {tab === 'schedule' && (
        <TimeScheduleClient data={scheduleData} projectName={projectName} />
      )}
    </div>
  );
}