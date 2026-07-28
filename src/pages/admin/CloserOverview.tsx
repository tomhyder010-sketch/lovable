import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { fetchAll, isConfigured } from "../../lib/api";
import {
  daysAgoISO,
  daysInMonth,
  fmtNum,
  fmtUsd,
  monthKey,
  monthLabel,
  pct,
  shiftMonthKey,
  sumBy,
  todayISO,
} from "../../lib/metrics";
import type { CloserEodReport } from "../../lib/closerEodFields";
import { Button, DateRange, Kpi, Panel, Select } from "../../components/ui";

const totalCash = (r: CloserEodReport) =>
  Number(r.cash_collected ?? 0) +
  Number(r.cash_collected_installments ?? 0) +
  Number(r.upsell_cash_collected ?? 0);

export default function CloserOverview() {
  const [from, setFrom] = useState(daysAgoISO(13));
  const [to, setTo] = useState(todayISO());
  const [closerName, setCloserName] = useState("all");
  const [closers, setClosers] = useState<string[]>([]);
  const [allReports, setAllReports] = useState<CloserEodReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!isConfigured()) {
      setLoading(false);
      return;
    }
    fetchAll()
      .then((data) => {
        setClosers(data.closers);
        setAllReports(data.closerReports);
        setLoading(false);
      })
      .catch((e) => {
        setLoadError(String(e.message || e));
        setLoading(false);
      });
  }, []);

  const reports = useMemo(
    () =>
      allReports
        .filter(
          (r) =>
            r.report_date >= from &&
            r.report_date <= to &&
            (closerName === "all" || r.closer_name === closerName)
        )
        .sort((a, b) => a.report_date.localeCompare(b.report_date)),
    [allReports, from, to, closerName]
  );

  // Full history for the selected closer, independent of the date-range
  // picker above (which defaults to 14 days) — monthly projections need
  // every report in a given calendar month, not just a recent slice.
  const reportsForCloser = useMemo(
    () =>
      allReports.filter(
        (r) => closerName === "all" || r.closer_name === closerName
      ),
    [allReports, closerName]
  );

  const currentMonthKey = useMemo(() => monthKey(new Date()), []);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey);

  const monthProjection = useMemo(() => {
    const [year, month] = selectedMonth.split("-").map(Number);
    const totalDays = daysInMonth(year, month - 1);
    const isCurrent = selectedMonth === currentMonthKey;
    const cashSoFar = sumBy(
      reportsForCloser.filter(
        (r) => r.report_date.slice(0, 7) === selectedMonth
      ),
      totalCash
    );
    const elapsedDays = isCurrent ? new Date().getDate() : totalDays;
    const dailyRate = elapsedDays > 0 ? cashSoFar / elapsedDays : 0;
    return {
      totalDays,
      elapsedDays,
      cashSoFar,
      dailyRate,
      projected: Math.round(dailyRate * totalDays),
      isCurrent,
    };
  }, [reportsForCloser, selectedMonth, currentMonthKey]);

  const totals = useMemo(() => {
    const sum = (key: string) => sumBy(reports, (r) => r[key] as number);
    return { sum };
  }, [reports]);

  const chartData = useMemo(() => {
    const byDate = new Map<
      string,
      { date: string; Upfront: number; Installments: number; Upsell: number }
    >();
    for (const r of reports) {
      const row = byDate.get(r.report_date) ?? {
        date: r.report_date.slice(5),
        Upfront: 0,
        Installments: 0,
        Upsell: 0,
      };
      row.Upfront += Number(r.cash_collected ?? 0);
      row.Installments += Number(r.cash_collected_installments ?? 0);
      row.Upsell += Number(r.upsell_cash_collected ?? 0);
      byDate.set(r.report_date, row);
    }
    return [...byDate.values()];
  }, [reports]);

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Closer analytics</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Show rate, qualification, and close performance per closer.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Select
            className="h-8 w-40 py-0 text-sm"
            value={closerName}
            onChange={(e) => setCloserName(e.target.value)}
          >
            <option value="all">All closers</option>
            {closers.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </Select>
          <DateRange
            from={from}
            to={to}
            onChange={(f, t) => {
              setFrom(f);
              setTo(t);
            }}
          />
        </div>
      </div>

      {!isConfigured() && (
        <div className="mt-6 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          Backend not connected yet — link the Google Sheet first (see README).
        </div>
      )}
      {loadError && (
        <div className="mt-6 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm">
          Couldn't reach the Google Sheet: {loadError}
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Kpi
          label="Meetings scheduled"
          value={fmtNum(totals.sum("meetings_scheduled"))}
        />
        <Kpi
          label="Meetings held"
          value={fmtNum(totals.sum("meetings_held"))}
          sub={`${fmtNum(totals.sum("no_shows"))} no-shows`}
        />
        <Kpi
          label="Calls qualified"
          value={fmtNum(totals.sum("qualified_calls"))}
        />
        <Kpi
          label="Deals closed"
          value={fmtNum(totals.sum("deals_closed"))}
          sub={`${fmtNum(totals.sum("offers_made"))} offers made`}
        />
        <Kpi
          label="Total cash collected"
          value={fmtUsd(
            totals.sum("cash_collected") +
              totals.sum("cash_collected_installments") +
              totals.sum("upsell_cash_collected")
          )}
          sub={`${reports.length} report${reports.length === 1 ? "" : "s"}`}
        />
      </div>

      <div className="mt-6">
        <Panel title="Cash breakdown">
          <div className="grid grid-cols-3 gap-3 text-center">
            {(
              [
                ["Upfront", totals.sum("cash_collected")],
                ["Installments", totals.sum("cash_collected_installments")],
                ["Upsell", totals.sum("upsell_cash_collected")],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="rounded-md bg-background/60 p-4">
                <div className="text-xs text-muted-foreground">{label}</div>
                <div className="mt-1 text-xl font-semibold tabular-nums">
                  {fmtUsd(value)}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="mt-6">
        <Panel title="Rates">
          <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
            {(
              [
                [
                  "Show rate",
                  pct(
                    totals.sum("meetings_held"),
                    totals.sum("meetings_scheduled")
                  ),
                  "held ÷ scheduled",
                ],
                [
                  "Qualification rate",
                  pct(
                    totals.sum("qualified_calls"),
                    totals.sum("meetings_held")
                  ),
                  "qualified ÷ held",
                ],
                [
                  "Offer rate",
                  pct(totals.sum("offers_made"), totals.sum("qualified_calls")),
                  "offers ÷ qualified",
                ],
                [
                  "Close rate",
                  pct(totals.sum("deals_closed"), totals.sum("offers_made")),
                  "closed ÷ offers",
                ],
              ] as const
            ).map(([label, value, sub]) => (
              <div key={label} className="rounded-md bg-background/60 p-3">
                <div className="text-xs text-muted-foreground">{label}</div>
                <div className="mt-1 text-lg font-semibold tabular-nums">
                  {value}
                </div>
                <div className="mt-0.5 text-[10px] text-muted-foreground/70">
                  {sub}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="mt-6">
        <Panel
          title="Projected cash collected by month"
          action={
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setSelectedMonth((k) => shiftMonthKey(k, -1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="w-32 text-center text-sm font-medium">
                {monthLabel(selectedMonth)}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                disabled={selectedMonth >= currentMonthKey}
                onClick={() => setSelectedMonth((k) => shiftMonthKey(k, 1))}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          }
        >
          {monthProjection.isCurrent && (
            <span className="mb-3 inline-block rounded-full bg-primary/15 px-2 py-0.5 text-[10px] text-primary">
              in progress
            </span>
          )}
          <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
            <div className="rounded-md bg-background/60 p-3">
              <div className="text-xs text-muted-foreground">
                Days elapsed
              </div>
              <div className="mt-1 text-lg font-semibold tabular-nums">
                {monthProjection.elapsedDays} / {monthProjection.totalDays}
              </div>
            </div>
            <div className="rounded-md bg-background/60 p-3">
              <div className="text-xs text-muted-foreground">
                Cash so far
              </div>
              <div className="mt-1 text-lg font-semibold tabular-nums">
                {fmtUsd(monthProjection.cashSoFar)}
              </div>
            </div>
            <div className="rounded-md bg-background/60 p-3">
              <div className="text-xs text-muted-foreground">Daily rate</div>
              <div className="mt-1 text-lg font-semibold tabular-nums">
                {fmtUsd(monthProjection.dailyRate)}/day
              </div>
            </div>
            <div className="rounded-md bg-primary/10 p-3">
              <div className="text-xs text-muted-foreground">
                Projected total
              </div>
              <div className="mt-1 text-lg font-semibold tabular-nums text-primary">
                {fmtUsd(monthProjection.projected)}
              </div>
            </div>
          </div>
        </Panel>
      </div>

      <div className="mt-6">
        <Panel title="Cash collected per day">
          {chartData.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {loading ? "Loading…" : "No reports in this range yet."}
            </p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis
                    dataKey="date"
                    stroke="var(--muted-foreground)"
                    fontSize={12}
                  />
                  <YAxis
                    allowDecimals={false}
                    stroke="var(--muted-foreground)"
                    fontSize={12}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--accent)" }}
                    formatter={(value: number) => fmtUsd(value)}
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      color: "var(--foreground)",
                    }}
                  />
                  <Legend />
                  <Bar
                    dataKey="Upfront"
                    stackId="a"
                    fill="var(--chart-1)"
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="Installments"
                    stackId="a"
                    fill="var(--chart-2)"
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="Upsell"
                    stackId="a"
                    fill="var(--chart-3)"
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>

      <div className="mt-6">
        <Panel title="Funnel">
          <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-5">
            {(
              [
                ["Scheduled", totals.sum("meetings_scheduled")],
                ["Held", totals.sum("meetings_held")],
                ["Qualified", totals.sum("qualified_calls")],
                ["Offers", totals.sum("offers_made")],
                ["Closed", totals.sum("deals_closed")],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="rounded-md bg-background/60 p-4">
                <div className="text-xs text-muted-foreground">{label}</div>
                <div className="mt-1 text-xl font-semibold tabular-nums">
                  {fmtNum(value)}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="mt-6">
        <Panel title="Recent reports">
          {reports.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {loading ? "Loading…" : "Nothing logged in this range yet."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="pb-2 pr-4 font-medium">Date</th>
                    <th className="pb-2 pr-4 font-medium">Closer</th>
                    <th className="pb-2 pr-4 text-right font-medium">Hours</th>
                    <th className="pb-2 pr-4 text-right font-medium">Held</th>
                    <th className="pb-2 pr-4 text-right font-medium">
                      Qualified
                    </th>
                    <th className="pb-2 pr-4 text-right font-medium">
                      Closed
                    </th>
                    <th className="pb-2 pr-4 text-right font-medium">
                      Total cash
                    </th>
                    <th className="pb-2 font-medium">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {[...reports].reverse().map((r) => (
                    <tr
                      key={`${r.closer_name}-${r.report_date}`}
                      className="border-t border-border"
                    >
                      <td className="py-2 pr-4 whitespace-nowrap">
                        {r.report_date}
                      </td>
                      <td className="py-2 pr-4">{r.closer_name}</td>
                      <td className="py-2 pr-4 text-right tabular-nums">
                        {r.hours_worked}
                      </td>
                      <td className="py-2 pr-4 text-right tabular-nums">
                        {fmtNum(r.meetings_held)}
                      </td>
                      <td className="py-2 pr-4 text-right tabular-nums">
                        {fmtNum(r.qualified_calls)}
                      </td>
                      <td className="py-2 pr-4 text-right tabular-nums">
                        {fmtNum(r.deals_closed)}
                      </td>
                      <td className="py-2 pr-4 text-right tabular-nums">
                        {fmtUsd(totalCash(r))}
                      </td>
                      <td className="max-w-64 truncate py-2 text-muted-foreground">
                        {r.notes ?? ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
