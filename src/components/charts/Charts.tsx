/**
 * Small chart kit for the admin console and company insights.
 *
 * Conventions (see the data-viz notes in index.css):
 *  - colours come from --viz-series-N in fixed slot order, never cycled;
 *  - one y-axis per chart; thin marks (2px lines, 4px rounded bar ends, 2px gaps);
 *  - hover tooltips on every chart, a legend for 2+ series, and a table view so
 *    nothing depends on colour alone.
 */

import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

export const SERIES = [1, 2, 3, 4, 5].map((n) => `var(--viz-series-${n})`);
const AXIS = { stroke: 'var(--viz-baseline)', tick: { fill: 'var(--viz-axis)', fontSize: 12 }, tickLine: false };

const fmtDay = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

// ---------------------------------------------------------------------------
// Stat tile: a headline number, optionally linking to the detail.
// ---------------------------------------------------------------------------

export function StatTile({
  label,
  value,
  hint,
  to,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  to?: string;
}) {
  const body = (
    <div className="rounded-lg border border-border bg-card p-5 h-full transition-colors hover:border-foreground/60">
      <p className="eyebrow">{label}</p>
      <p className="font-display text-4xl text-foreground mt-3">{value}</p>
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </div>
  );
  return to ? (
    <Link to={to} className="block h-full">
      {body}
    </Link>
  ) : (
    body
  );
}

// ---------------------------------------------------------------------------
// Chart card with a chart / table toggle.
// ---------------------------------------------------------------------------

export function ChartCard({
  title,
  description,
  table,
  children,
  empty,
}: {
  title: string;
  description?: string;
  /** Rows for the accessible table view: first column is the label. */
  table: { columns: string[]; rows: (string | number)[][] };
  children: ReactNode;
  empty?: boolean;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <Card className="viz-root">
      <CardHeader className="flex flex-row items-start justify-between space-y-0 gap-4">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        {!empty && (
          <button
            className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground shrink-0"
            onClick={() => setAsTable((v) => !v)}
            aria-pressed={asTable}
          >
            {asTable ? 'View as chart' : 'View as table'}
          </button>
        )}
      </CardHeader>
      <CardContent>
        {empty ? (
          <p className="text-sm text-muted-foreground py-10 text-center">No data yet.</p>
        ) : asTable ? (
          <div className="max-h-72 overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted-foreground">
                  {table.columns.map((c, i) => (
                    <th key={c} className={`py-1.5 font-medium ${i ? 'text-right' : ''}`}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {table.rows.map((row, r) => (
                  <tr key={r} className="border-t border-border">
                    {row.map((cell, i) => (
                      <td key={i} className={`py-1.5 ${i ? 'text-right' : ''}`}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  );
}

function TooltipBox({ title, rows }: { title: string; rows: { label: string; value: string; color?: string }[] }) {
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-lg">
      <p className="font-medium text-foreground mb-1">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="flex items-center gap-2 text-muted-foreground">
          {row.color && <span className="inline-block h-2 w-2 rounded-full" style={{ background: row.color }} />}
          <span>{row.label}</span>
          <span className="ml-auto pl-3 font-medium text-foreground tabular-nums">{row.value}</span>
        </p>
      ))}
    </div>
  );
}

function Legend({ items }: { items: { label: string; color: string }[] }) {
  if (items.length < 2) return null;
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 mb-3 text-xs text-muted-foreground">
      {items.map((item) => (
        <span key={item.label} className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: item.color }} />
          {item.label}
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Daily trend: up to 3 series of counts on one axis (same unit, so one scale).
// ---------------------------------------------------------------------------

export function TrendChart({
  title,
  description,
  series,
}: {
  title: string;
  description?: string;
  series: { label: string; data: { date: string; count: number }[] }[];
}) {
  const rows = useMemo(() => {
    const dates = series[0]?.data.map((p) => p.date) ?? [];
    return dates.map((date, i) => {
      const row: Record<string, string | number> = { date };
      series.forEach((s) => (row[s.label] = s.data[i]?.count ?? 0));
      return row;
    });
  }, [series]);
  const total = rows.reduce((sum, r) => sum + series.reduce((s, x) => s + Number(r[x.label] || 0), 0), 0);

  return (
    <ChartCard
      title={title}
      description={description}
      empty={total === 0}
      table={{
        columns: ['Date', ...series.map((s) => s.label)],
        rows: rows.filter((r) => series.some((s) => Number(r[s.label]) > 0)).map((r) => [fmtDay(String(r.date)), ...series.map((s) => Number(r[s.label]))]),
      }}
    >
      <Legend items={series.map((s, i) => ({ label: s.label, color: SERIES[i] }))} />
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
            <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
            <XAxis dataKey="date" {...AXIS} tickFormatter={fmtDay} interval="preserveStartEnd" minTickGap={24} />
            <YAxis {...AXIS} axisLine={false} allowDecimals={false} width={48} />
            <Tooltip
              cursor={{ stroke: 'var(--viz-axis)', strokeDasharray: '3 3' }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={fmtDay(String(label))}
                    rows={payload.map((p, i) => ({ label: String(p.name), value: String(p.value), color: SERIES[i] }))}
                  />
                ) : null
              }
            />
            {series.map((s, i) => (
              <Line
                key={s.label}
                type="monotone"
                dataKey={s.label}
                name={s.label}
                stroke={SERIES[i]}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--viz-surface)' }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

// ---------------------------------------------------------------------------
// Single-series bars (one colour: magnitude, not identity).
// ---------------------------------------------------------------------------

export function BarSeries({
  title,
  description,
  data,
  format = (v) => v.toLocaleString('en-IN'),
  horizontal = false,
  valueLabel = 'Value',
}: {
  title: string;
  description?: string;
  data: { label: string; value: number }[];
  format?: (v: number) => string;
  horizontal?: boolean;
  valueLabel?: string;
}) {
  const empty = data.every((d) => !d.value);
  return (
    <ChartCard
      title={title}
      description={description}
      empty={empty}
      table={{ columns: ['', valueLabel], rows: data.map((d) => [d.label, format(d.value)]) }}
    >
      <div style={{ height: horizontal ? Math.max(160, data.length * 36) : 224 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout={horizontal ? 'vertical' : 'horizontal'}
            margin={{ top: 8, right: horizontal ? 48 : 8, bottom: 0, left: horizontal ? 8 : 4 }}
            barCategoryGap={horizontal ? 8 : '20%'}
          >
            <CartesianGrid vertical={horizontal} horizontal={!horizontal} stroke="var(--viz-grid)" />
            {horizontal ? (
              <>
                <XAxis type="number" {...AXIS} allowDecimals={false} hide />
                <YAxis type="category" dataKey="label" {...AXIS} axisLine={false} width={120} />
              </>
            ) : (
              <>
                <XAxis dataKey="label" {...AXIS} interval={0} />
                <YAxis {...AXIS} axisLine={false} allowDecimals={false} width={72} tickFormatter={(v) => format(Number(v))} />
              </>
            )}
            <Tooltip
              cursor={{ fill: 'hsl(var(--muted) / 0.4)' }}
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={String(payload[0].payload.label)}
                    rows={[{ label: valueLabel, value: format(Number(payload[0].value)) }]}
                  />
                ) : null
              }
            />
            <Bar
              dataKey="value"
              fill={SERIES[0]}
              radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]}
              maxBarSize={horizontal ? 22 : 40}
              isAnimationActive={false}
            >
              {horizontal && (
                <LabelList dataKey="value" position="right" formatter={(v: number) => format(v)} fill="hsl(var(--muted-foreground))" fontSize={12} />
              )}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

// ---------------------------------------------------------------------------
// Stacked horizontal bars: one row per item, one segment per category (<= 5).
// ---------------------------------------------------------------------------

export function StackedBars({
  title,
  description,
  rows,
  categories,
}: {
  title: string;
  description?: string;
  rows: { label: string; values: Record<string, number> }[];
  categories: { key: string; label: string }[];
}) {
  const data = rows.map((r) => ({ label: r.label, ...r.values, total: categories.reduce((s, c) => s + (r.values[c.key] || 0), 0) }));
  const empty = data.every((d) => !d.total);
  return (
    <ChartCard
      title={title}
      description={description}
      empty={empty}
      table={{
        columns: ['', ...categories.map((c) => c.label), 'Total'],
        rows: data.map((d) => [d.label, ...categories.map((c) => Number((d as unknown as Record<string, unknown>)[c.key] || 0)), d.total]),
      }}
    >
      <Legend items={categories.map((c, i) => ({ label: c.label, color: SERIES[i] }))} />
      <div style={{ height: Math.max(140, data.length * 40) }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 40, bottom: 0, left: 8 }} barCategoryGap={10}>
            <XAxis type="number" hide allowDecimals={false} />
            <YAxis type="category" dataKey="label" {...AXIS} axisLine={false} width={140} />
            <Tooltip
              cursor={{ fill: 'hsl(var(--muted) / 0.4)' }}
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={String(payload[0].payload.label)}
                    rows={[
                      ...categories.map((c, i) => ({
                        label: c.label,
                        value: String(payload[0].payload[c.key] || 0),
                        color: SERIES[i],
                      })),
                      { label: 'Total', value: String(payload[0].payload.total) },
                    ]}
                  />
                ) : null
              }
            />
            {categories.map((c, i) => (
              <Bar
                key={c.key}
                dataKey={c.key}
                name={c.label}
                stackId="stack"
                fill={SERIES[i]}
                // 2px surface-coloured stroke = the gap between stacked segments
                stroke="var(--viz-surface)"
                strokeWidth={2}
                maxBarSize={24}
                isAnimationActive={false}
                radius={i === categories.length - 1 ? [0, 4, 4, 0] : 0}
              >
                {i === categories.length - 1 && (
                  <LabelList dataKey="total" position="right" fill="hsl(var(--muted-foreground))" fontSize={12} />
                )}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

export const formatINR = (v: number) =>
  v >= 100000 ? `₹${(v / 100000).toFixed(v >= 1000000 ? 0 : 1)}L` : `₹${Math.round(v).toLocaleString('en-IN')}`;
