import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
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
import { ChevronLeft } from "lucide-react";
import { fetchAll, isConfigured } from "../../lib/api";
import {
  daysAgoISO,
  fmtNum,
  fmtUsd,
  pct,
  sumBy,
  todayISO,
} from "../../lib/metrics";
import type { ClientEodReport } from "../../lib/clientEodFields";
import { DateRange, Kpi, Panel } from "../../components/ui";
import { DASHBOARD_PATH } from "../../lib/paths";

export default function ClientOverview() {
  const { client } = useParams<{ client: string }>();
  const clientName = decodeURIComponent(client ?? "");

  const [from, setFrom] = useState(daysAgoISO(13));
  const [to, setTo] = useState(todayISO());
  const [allReports, setAllReports] = useState<ClientEodReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!isConfigured()) {
      setLoading(false);
      return;
    }
    fetchAll()
      .then((data) => {
        setAllReports(
          data.clientReports.filter((r) => r.client_name === clientName)
        );
        setLoading(false);
      })
      .catch((e) => {
        setLoadError(String(e.message || e));
        setLoading(false);
      });
  }, [clientName]);

  const reports = useMemo(
    () =>
      allReports
        .filter((r) => r.report_date >= from && r.report_date <= to)
        .sort((a, b) => a.report_date.localeCompare(b.report_date)),
    [allReports, from, to]
  );

  const totals = useMemo(() => {
    const sum = (key: string) => sumBy(reports, (r) => r[key] as number);
    return { sum };
  }, [reports]);

  const chartData = useMemo(() => {
    const byDate = new Map<
      string,
      { date: string; Contacted: number; Booked: number; Closed: number }
    >();
    for (const r of reports) {
      const row = byDate.get(r.report_date) ?? {
        date: r.report_date.slice(5),
        Contacted: 0,
        Booked: 0,
        Closed: 0,
      };
      row.Contacted += Number(r.leads_contacted ?? 0);
      row.Booked += Number(r.quotes_booked ?? 0);
      row.Closed += Number(r.deals_closed ?? 0);
      byDate.set(r.report_date, row);
    }
    return [...byDate.values()];
  }, [reports]);

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <Link
        to={`${DASHBOARD_PATH}/clients`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> All clients
      </Link>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{clientName}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Ad leads, quotes, and closes for this client.
          </p>
        </div>
        <DateRange
          from={from}
          to={to}
          onChange={(f, t) => {
            setFrom(f);
            setTo(t);
          }}
        />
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

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label="Leads contacted"
          value={fmtNum(totals.sum("leads_contacted"))}
          sub={`${fmtNum(totals.sum("new_leads_assigned"))} assigned`}
        />
        <Kpi
          label="Quotes booked"
          value={fmtNum(totals.sum("quotes_booked"))}
          sub={`${fmtNum(totals.sum("quotes_held"))} held`}
        />
        <Kpi
          label="Deals closed"
          value={fmtNum(totals.sum("deals_closed"))}
          sub={`${fmtNum(totals.sum("no_shows"))} no-shows`}
        />
        <Kpi
          label="Revenue closed"
          value={fmtUsd(totals.sum("revenue_closed"))}
          sub={`${reports.length} report${reports.length === 1 ? "" : "s"}`}
        />
      </div>

      <div className="mt-6">
        <Panel title="Rates">
          <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-5">
            {(
              [
                [
                  "Contact rate",
                  pct(
                    totals.sum("leads_contacted"),
                    totals.sum("new_leads_assigned")
                  ),
                  "contacted ÷ assigned",
                ],
                [
                  "Reach rate",
                  pct(totals.sum("leads_reached"), totals.sum("leads_contacted")),
                  "reached ÷ contacted",
                ],
                [
                  "Booking rate",
                  pct(totals.sum("quotes_booked"), totals.sum("leads_reached")),
                  "booked ÷ reached",
                ],
                [
                  "Show rate",
                  pct(totals.sum("quotes_held"), totals.sum("quotes_booked")),
                  "held ÷ booked",
                ],
                [
                  "Close rate",
                  pct(totals.sum("deals_closed"), totals.sum("quotes_held")),
                  "closed ÷ held",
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
        <Panel title="Leads contacted, quotes booked, and deals closed per day">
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
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      color: "var(--foreground)",
                    }}
                  />
                  <Legend />
                  <Bar
                    dataKey="Contacted"
                    fill="var(--chart-1)"
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="Booked"
                    fill="var(--chart-2)"
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="Closed"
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
                    <th className="pb-2 pr-4 font-medium">Setter</th>
                    <th className="pb-2 pr-4 text-right font-medium">
                      Contacted
                    </th>
                    <th className="pb-2 pr-4 text-right font-medium">
                      Booked
                    </th>
                    <th className="pb-2 pr-4 text-right font-medium">Held</th>
                    <th className="pb-2 pr-4 text-right font-medium">
                      Closed
                    </th>
                    <th className="pb-2 pr-4 text-right font-medium">
                      Revenue
                    </th>
                    <th className="pb-2 font-medium">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {[...reports].reverse().map((r) => (
                    <tr
                      key={`${r.client_name}-${r.report_date}`}
                      className="border-t border-border"
                    >
                      <td className="py-2 pr-4 whitespace-nowrap">
                        {r.report_date}
                      </td>
                      <td className="py-2 pr-4">{r.setter_name}</td>
                      <td className="py-2 pr-4 text-right tabular-nums">
                        {fmtNum(r.leads_contacted)}
                      </td>
                      <td className="py-2 pr-4 text-right tabular-nums">
                        {fmtNum(r.quotes_booked)}
                      </td>
                      <td className="py-2 pr-4 text-right tabular-nums">
                        {fmtNum(r.quotes_held)}
                      </td>
                      <td className="py-2 pr-4 text-right tabular-nums">
                        {fmtNum(r.deals_closed)}
                      </td>
                      <td className="py-2 pr-4 text-right tabular-nums">
                        {fmtUsd(r.revenue_closed)}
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
