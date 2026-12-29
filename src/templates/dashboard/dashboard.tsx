/*
 * Dashboard, based on the "dashboard" page template of Astryx 0.7.34
 * (https://github.com/meta/astryx), used under the license below.
 *
 * Use it as the whole page. A new Vite project imports the styles of its demo
 * page (index.css) in main.tsx, so remove that import.
 *
 * To use your own figures, change these: loadSampleReport (or pass the
 * loadReport prop), the PERIODS list, the text "Harbour Supplies", and the line
 * under LOAD ON OPEN, which you uncomment to load when the page opens. The
 * page opens on invented figures. The charts are plain SVG, with no chart
 * library.
 *
 * MIT License
 *
 * Copyright (c) 2026 Meta Platforms, Inc.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

'use client';

import {useEffect, useRef, useState, type CSSProperties} from 'react';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/fonts.css';
import '@astryxdesign/theme-neutral/theme.css';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Grid} from '@astryxdesign/core/Grid';
import {useAnnounce} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {HStack, Layout, LayoutContent, VStack} from '@astryxdesign/core/Layout';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Theme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';

export type DashboardState = 'normal' | 'loading' | 'empty' | 'error';

export type Period = '7' | '30' | '90';

export interface Metric {
  label: string;
  value: string;
  /** Change against the period before, in percent. */
  change: number;
  /** Whether a rise is good news. */
  higherIsBetter: boolean;
  trend: number[];
}

export interface Report {
  /** One value per point of the chart, oldest first. */
  series: {label: string; color: string; values: number[]}[];
  /** Under the chart: the first, middle and last moment it covers. */
  axis: [string, string, string];
  metrics: Metric[];
  regions: {label: string; value: number}[];
  pages: {path: string; views: number}[];
}

export interface DashboardProps {
  /** Opens the page in this state. Leave it out to start with the sample figures. */
  initialState?: DashboardState;
  /** Called when using the page changes its state. */
  onStateChange?: (state: DashboardState) => void;
  /**
   * Called when the period changes, by "Reload" and by "Try again". Resolve
   * with null when there is nothing to show yet, and reject when it fails.
   */
  loadReport?: (period: Period) => Promise<Report | null>;
}

const PERIODS: {value: Period; label: string}[] = [
  {value: '7', label: '7 days'},
  {value: '30', label: '30 days'},
  {value: '90', label: '90 days'},
];

const BLUE = 'var(--color-data-categorical-blue, #0171E3)';
const ORANGE = 'var(--color-data-categorical-orange, #EB6E00)';
const PURPLE = 'var(--color-data-categorical-purple, #6B1EFD)';

// The last day of the sample figures.
const TODAY = Date.UTC(2026, 11, 29);

// Invented daily figures for the 180 days up to TODAY, oldest first. Every number
// on the page is worked out from these, so that the cards, the chart and the
// lists agree for each period.
const DAYS = Array.from({length: 180}, (_, i) => {
  const desktop = Math.round(48 + i * 0.12 + 10 * Math.sin(i * 0.9) + 6 * Math.sin(i / 11));
  const mobile = Math.round(26 + i * 0.1 + 7 * Math.sin(i * 0.9 + 2) + 4 * Math.sin(i / 7));
  const visitors = desktop + mobile;
  return {
    desktop,
    mobile,
    visitors,
    views: Math.round(visitors * (1.75 + 0.15 * Math.sin(i / 5))),
    minutes: 4.5 + 0.5 * Math.sin(i / 13) + 0.2 * Math.sin(i / 3),
    bounce: 44 - i * 0.02 + 3 * Math.sin(i / 9),
  };
});

type Day = (typeof DAYS)[number];

const sum = (days: Day[], pick: (day: Day) => number) => days.reduce((total, d) => total + pick(d), 0);
// An average over visitors, not over days.
const average = (days: Day[], pick: (day: Day) => number) =>
  sum(days, d => pick(d) * d.visitors) / sum(days, d => d.visitors);
const count = (n: number) => n.toLocaleString('en-US');
const dayName = new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'short', timeZone: 'UTC'});

/** Splits a total by shares; the last part takes what rounding leaves over. */
function split(total: number, parts: [string, number][]) {
  let left = total;
  return parts.map(([label, share], index) => {
    const value = index === parts.length - 1 ? left : Math.round(total * share);
    left -= value;
    return {label, value};
  });
}

function sampleReport(period: Period): Report {
  const length = Number(period);
  const now = DAYS.slice(-length);
  const before = DAYS.slice(-2 * length, -length);
  const metric = (
    label: string,
    of: (days: Day[]) => number,
    show: (value: number) => string,
    pick: (day: Day) => number,
    higherIsBetter: boolean,
  ): Metric => ({
    label,
    value: show(of(now)),
    change: Math.round((of(now) / of(before) - 1) * 1000) / 10,
    higherIsBetter,
    trend: now.map(pick),
  });
  const visitors = sum(now, d => d.visitors);
  const views = sum(now, d => d.views);
  const moment = (daysAgo: number) => dayName.format(TODAY - daysAgo * 86_400_000);
  return {
    series: [
      {label: 'All visitors', color: BLUE, values: now.map(d => d.visitors)},
      {label: 'Desktop', color: ORANGE, values: now.map(d => d.desktop)},
      {label: 'Mobile', color: PURPLE, values: now.map(d => d.mobile)},
    ],
    axis: [moment(length - 1), moment(Math.floor((length - 1) / 2)), moment(0)],
    metrics: [
      metric('Visitors', days => sum(days, d => d.visitors), count, d => d.visitors, true),
      metric('Page views', days => sum(days, d => d.views), count, d => d.views, true),
      metric('Average visit', days => average(days, d => d.minutes), v => `${v.toFixed(1)} min`, d => d.minutes, true),
      metric('Bounce rate', days => average(days, d => d.bounce), v => `${v.toFixed(1)}%`, d => d.bounce, false),
    ],
    regions: split(visitors, [
      ['Europe', 0.38],
      ['Americas', 0.27],
      ['Asia Pacific', 0.19],
      ['Africa', 0.08],
      ['Middle East', 0.05],
      ['Elsewhere', 0.03],
    ]),
    pages: split(views, [
      ['/home', 0.29],
      ['/products', 0.22],
      ['/pricing', 0.16],
      ['/journal', 0.13],
      ['/help', 0.11],
      ['Other pages', 0.09],
    ]).map(({label, value}) => ({path: label, views: value})),
  };
}

// Demo only: replace with your own call.
async function loadSampleReport(period: Period): Promise<Report | null> {
  await new Promise(done => setTimeout(done, 700));
  return sampleReport(period);
}

/** The points of a line in a box of 100 by 100, zero at the bottom. */
function points(values: number[], min: number, max: number) {
  // One value is drawn as a flat line: a line needs two ends.
  const drawn = values.length === 1 ? [values[0], values[0]] : values;
  return drawn
    .map((v, i) => `${(i / Math.max(drawn.length - 1, 1)) * 100},${100 - ((v - min) / (max - min || 1)) * 100}`)
    .join(' ');
}

function Lines({
  lines,
  min,
  max,
  height,
  label,
}: {
  lines: {color: string; values: number[]}[];
  min: number;
  max: number;
  height: number;
  label?: string;
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      width="100%"
      height={height}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{display: 'block', overflow: 'visible'}}>
      {label &&
        [0, 25, 50, 75, 100].map(y => (
          <line
            key={y}
            x1="0"
            x2="100"
            y1={y}
            y2={y}
            stroke="var(--color-border)"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      {lines.map(line => (
        <polyline
          key={line.color}
          points={points(line.values, min, max)}
          fill="none"
          stroke={line.color}
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

function Swatch({color}: {color: string}) {
  return (
    <span
      aria-hidden
      style={{width: 10, height: 10, borderRadius: 2, background: color, flexShrink: 0}}
    />
  );
}

function ActiveVisitors({report, period}: {report: Report; period: Period}) {
  const top = Math.ceil(Math.max(1, ...report.series.flatMap(s => s.values)) / 20) * 20;
  return (
    <Card padding={4}>
      <VStack gap={3} hAlign="stretch">
        <Heading level={2}>Visitors per day</Heading>
        <HStack gap={3}>
          <VStack hAlign="end" style={{justifyContent: 'space-between', height: 220}}>
            {[top, top / 2, 0].map(tick => (
              <Text key={tick} type="supporting" color="secondary" hasTabularNumbers>
                {tick}
              </Text>
            ))}
          </VStack>
          <div style={{flex: 1, minWidth: 0}}>
            <Lines
              lines={report.series}
              min={0}
              max={top}
              height={220}
              label={`Visitors per day over ${period} days: ${report.series
                .map(s => `${s.label} ends at ${s.values.at(-1)}`)
                .join(', ')}`}
            />
            <HStack hAlign="between" paddingBlock={1}>
              {/* By position: a short report repeats a date. */}
              {report.axis.map((moment, index) => (
                <Text key={index} type="supporting" color="secondary">
                  {moment}
                </Text>
              ))}
            </HStack>
          </div>
        </HStack>
        <HStack gap={4} wrap="wrap">
          {report.series.map(s => (
            <HStack key={s.label} gap={2} vAlign="center">
              <Swatch color={s.color} />
              <Text type="supporting">{s.label}</Text>
            </HStack>
          ))}
        </HStack>
      </VStack>
    </Card>
  );
}

function MetricCard({metric, period}: {metric: Metric; period: Period}) {
  const rose = metric.change > 0;
  const good = rose === metric.higherIsBetter;
  return (
    <Card padding={4}>
      <VStack gap={2} hAlign="stretch">
        <Text type="label">{metric.label}</Text>
        <Text type="display-3" hasTabularNumbers>
          {metric.value}
        </Text>
        <HStack gap={1} vAlign="center">
          {metric.change !== 0 && (
            <Icon icon={rose ? 'arrowUp' : 'arrowDown'} size="xsm" color={good ? 'success' : 'error'} />
          )}
          <Text type="supporting" color="secondary">
            {metric.change === 0
              ? `Same as the ${period} days before`
              : `${rose ? 'Up' : 'Down'} ${Math.abs(metric.change)}% on the ${period} days before`}
          </Text>
        </HStack>
        <Lines
          lines={[{color: BLUE, values: metric.trend}]}
          min={Math.min(...metric.trend)}
          max={Math.max(...metric.trend)}
          height={36}
        />
      </VStack>
    </Card>
  );
}

function Shares({title, unit, rows}: {title: string; unit: string; rows: {label: string; value: number}[]}) {
  const most = Math.max(1, ...rows.map(r => r.value));
  return (
    <Card padding={4}>
      <VStack gap={3} hAlign="stretch">
        <Heading level={2}>{title}</Heading>
        {rows.map(r => (
          <VStack key={r.label} gap={1} hAlign="stretch">
            <HStack hAlign="between">
              <Text style={WRAP}>{r.label}</Text>
              <Text color="secondary" hasTabularNumbers style={{flexShrink: 0}}>
                {r.value.toLocaleString('en-US')} {unit}
              </Text>
            </HStack>
            <ProgressBar value={r.value} max={most} label={`${r.label} ${unit}`} isLabelHidden />
          </VStack>
        ))}
      </VStack>
    </Card>
  );
}

// A long name wraps inside its row instead of being cut off.
const WRAP: CSSProperties = {minWidth: 0, overflowWrap: 'anywhere'};
const TWO_UP = {minWidth: 300, max: 2, repeat: 'fit'} as const;
const FOUR_UP = {minWidth: 220, max: 4, repeat: 'fit'} as const;
const CARD_PLACEHOLDER: CSSProperties = {width: '100%'};

function LoadingCards() {
  return (
    <VStack gap={4} hAlign="stretch" aria-busy="true">
      <Skeleton height={300} style={CARD_PLACEHOLDER} />
      <Grid columns={FOUR_UP} gap={4}>
        {[0, 1, 2, 3].map(i => (
          <Skeleton key={i} height={160} index={i} />
        ))}
      </Grid>
      <Grid columns={TWO_UP} gap={4}>
        <Skeleton height={120} />
        <Skeleton height={120} index={1} />
      </Grid>
    </VStack>
  );
}

function DashboardPage({
  initialState = 'normal',
  onStateChange,
  loadReport = loadSampleReport,
}: DashboardProps) {
  const [period, setPeriod] = useState<Period>('30');
  const [load, setLoad] = useState<'ready' | 'loading' | 'error'>(
    initialState === 'loading' || initialState === 'error' ? initialState : 'ready',
  );
  const [report, setReport] = useState<Report | null>(() =>
    initialState === 'empty' ? null : sampleReport('30'),
  );
  const state: DashboardState = load !== 'ready' ? load : report ? 'normal' : 'empty';
  const headingRef = useRef<HTMLHeadingElement>(null);
  // Only the answer to the latest request is shown.
  const request = useRef(0);
  const announce = useAnnounce();

  useEffect(() => () => void (request.current += 1), []);

  // LOAD ON OPEN: uncomment to open with the result of your own call.
  // useEffect(() => void reload(period), []);

  const reported = useRef(state);
  useEffect(() => {
    if (state === reported.current) return;
    reported.current = state;
    onStateChange?.(state);
  }, [state, onStateChange]);

  async function reload(next: Period) {
    const mine = ++request.current;
    setLoad('loading');
    try {
      const loaded = await loadReport(next);
      if (mine !== request.current) return;
      setReport(loaded);
      setLoad('ready');
      announce(loaded ? `Figures for ${next} days loaded` : 'There are no figures yet');
    } catch {
      if (mine === request.current) setLoad('error');
    }
  }

  return (
    <Layout
      height="auto"
      contentWidth={1200}
      content={
        <LayoutContent role="main" padding={6} isScrollable={false}>
          <VStack gap={4} hAlign="stretch">
            <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
              <VStack gap={1}>
                <Heading level={1} ref={headingRef} tabIndex={-1}>
                  Dashboard
                </Heading>
                <Text color="secondary">Harbour Supplies online shop</Text>
              </VStack>
              <HStack gap={2} vAlign="center" wrap="wrap">
                <SegmentedControl
                  label="Period"
                  value={period}
                  onChange={next => {
                    setPeriod(next as Period);
                    void reload(next as Period);
                  }}>
                  {PERIODS.map(p => (
                    <SegmentedControlItem key={p.value} value={p.value} label={p.label} />
                  ))}
                </SegmentedControl>
                <Button label="Reload" isDisabled={state === 'loading'} onClick={() => void reload(period)} />
              </HStack>
            </HStack>

            {state === 'error' && (
              <Banner
                role="alert"
                status="error"
                title="The figures could not be loaded"
                description="Check your connection, then try again."
                endContent={
                  <Button
                    label="Try again"
                    size="sm"
                    onClick={() => {
                      headingRef.current?.focus();
                      void reload(period);
                    }}
                  />
                }
              />
            )}
            {state === 'loading' && <LoadingCards />}
            {state === 'empty' && (
              <EmptyState
                headingLevel={2}
                title="No visits yet"
                description="Figures appear here after your site has its first visitor."
              />
            )}
            {state === 'normal' && report && (
              <>
                <ActiveVisitors report={report} period={period} />
                <Grid columns={FOUR_UP} gap={4}>
                  {report.metrics.map(metric => (
                    <MetricCard key={metric.label} metric={metric} period={period} />
                  ))}
                </Grid>
                <Grid columns={TWO_UP} gap={4} align="start">
                  <Shares title="Where visitors are" unit="visitors" rows={report.regions} />
                  <Shares
                    title="Most viewed pages"
                    unit="views"
                    rows={report.pages.map(p => ({label: p.path, value: p.views}))}
                  />
                </Grid>
              </>
            )}
          </VStack>
        </LayoutContent>
      }
    />
  );
}

export default function Dashboard(props: DashboardProps) {
  return (
    <Theme theme={neutralTheme} mode="light">
      {/* Its own colours and alignment, so that the page stays readable where a
          new Vite project's index.css is kept, also in dark mode. */}
      <div
        style={
          {
            '--text-h': 'var(--color-text-primary)',
            background: 'var(--color-background-surface)',
            color: 'var(--color-text-primary)',
            textAlign: 'start',
            letterSpacing: 'normal',
            minHeight: '100dvh',
          } as CSSProperties
        }>
          <DashboardPage {...props} />
      </div>
    </Theme>
  );
}
