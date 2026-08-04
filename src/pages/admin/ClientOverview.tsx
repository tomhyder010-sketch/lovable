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
import { Copy, Plus } from "lucide-react";
import { toast } from "sonner";
import { addClient, fetchAll, isConfigured } from "../../lib/api";
import {
  daysAgoISO,
  fmtNum,
  fmtUsd,
  pct,
  sumBy,
  todayISO,
} from "../../lib/metrics";
import type { ClientEodReport } from "../../lib/clientEodFields";
import { CLIENT_FORM_PATH } from "../../lib/paths";
import { Button, DateRange, Input, Kpi, Panel, Select } from "../../components/ui";

export default function ClientOverview() {
  const [from, setFrom] = useState(daysAgoISO(13));
  const [to, setTo] = useState(todayISO());
  const [clientName, setClientName] = useState("all");
  const [clients, setClients] = useState<string[]>([]);
  const [allReports, setAllReports] = useState<ClientEodReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [newClient, setNewClient] = useState("");
  const [adding, setAdding] = useState(false);

  const load = () => {
    if (!isConfigured()) {
      setLoading(false);
      return;
    }
    fetchAll()
      .then((data) => {
        setClients(data.clients);
        setAllReports(data.clientReports);
        setLoading(false);
      })
      .catch((e) => {
        setLoadError(String(e.message || e));
        setLoading(false);
      });
  };

  useEffect(load, []);

  const submitAdd = async () => {
    const trimmed = newClient.trim();
    if (!trimmed) return;
    setAdding(true);
    try {
      await addClient(trimmed);
      toast.success(`Added ${trimmed}.`);
      setNewClient("");
      load();
    } catch (e) {
      toast.error(String((e as Error).message || e));
    } finally {
      setAdding(false);
    }
  };

  const copySetterLink = () => {
    const url = `${window.location.origin}${window.location.pathname}#${CLIENT_FORM_PATH}/${encodeURIComponent(
      clientName
    )}`;
    navigator.clipboard.writeText(url);
    toast.success("Setter link copied — this client is pre-selected, no dropdown for them to pick wrong.");
  };

  const reports = useMemo(
    () =>
      allReports
        .filter(
          (r) =>
            r.report_date >= from &&
            r.report_date <= to &&
            (clientName === "all" || r.client_name === clientName)
        )
        .sort((a, b) => a.report_date.localeCompare(b.report_date)),
    [allReports, from, to, clientName]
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Client analytics</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Ad leads, quotes, and closes per home improvement client.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Select
            className="h-8 w-40 py-0 text-sm"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
          >
            <option value="all">All clients</option>
            {clients.map((name) => (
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

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Input
          value={newClient}
          onChange={(e) => setNewClient(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submitAdd();
          }}
          placeholder="New client name"
          className="h-8 max-w-56 py-0 text-sm"
        />
        <Button
          size="sm"
          onClick={submitAdd}
          disabled={adding || !newClient.trim()}
        >
          <Plus className="h-4 w-4" /> Add Client
        </Button>
        {clientName !== "all" && (
          <Button variant="outline" size="sm" onClick={copySetterLink}>
            <Copy className="h-4 w-4" /> Copy {clientName}'s setter link
          </Button>
        )}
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
      {isConfigured() && !loading && clients.length === 0 && (
        <div className="mt-6 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          No clients yet — add one above to get started.
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label="Leads contacted"
          value={fmtNum(totals.sum("leads_contacted"))}
          sub={`${fmtNum(totals.sum("leads_reached"))} reached`}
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
          <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
            {(
              [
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
                    <th className="pb-2 pr-4 font-medium">Client</th>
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
                      <td className="py-2 pr-4">{r.client_name}</td>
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
