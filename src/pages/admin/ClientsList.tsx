import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Plus } from "lucide-react";
import { toast } from "sonner";
import { addClient, fetchAll, isConfigured } from "../../lib/api";
import { DASHBOARD_PATH } from "../../lib/paths";
import type { ClientEodReport } from "../../lib/clientEodFields";
import { Button, Input } from "../../components/ui";

export default function ClientsList() {
  const [clients, setClients] = useState<string[]>([]);
  const [reports, setReports] = useState<ClientEodReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [newClient, setNewClient] = useState("");
  const [adding, setAdding] = useState(false);

  const load = () => {
    if (!isConfigured()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchAll()
      .then((data) => {
        setClients(data.clients);
        setReports(data.clientReports);
        setLoading(false);
      })
      .catch((e) => {
        setLoadError(String(e.message || e));
        setLoading(false);
      });
  };

  useEffect(load, []);

  const clientCards = useMemo(() => {
    return [...clients]
      .sort((a, b) => a.localeCompare(b))
      .map((name) => {
        const clientReports = reports.filter((r) => r.client_name === name);
        const lastReport = clientReports
          .map((r) => r.report_date)
          .sort()
          .at(-1);
        return { name, count: clientReports.length, lastReport };
      });
  }, [clients, reports]);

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

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <div>
        <h1 className="text-2xl font-semibold">Clients</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Home improvement clients whose ad leads and quotes are being
          tracked. Add a client, then click into it for its own EOD history.
        </p>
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

      <div className="mt-6 flex gap-2 rounded-lg border border-border bg-card p-4">
        <Input
          value={newClient}
          onChange={(e) => setNewClient(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submitAdd();
          }}
          placeholder="New client name"
          className="max-w-xs"
        />
        <Button onClick={submitAdd} disabled={adding || !newClient.trim()}>
          <Plus className="h-4 w-4" /> Add Client
        </Button>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {clientCards.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">
            {loading ? "Loading…" : "No clients yet — add one above."}
          </p>
        ) : (
          clientCards.map((client) => (
            <Link
              key={client.name}
              to={`${DASHBOARD_PATH}/clients/${encodeURIComponent(client.name)}`}
              className="flex items-center justify-between rounded-lg border border-border bg-card p-4 transition hover:bg-accent/60"
            >
              <div>
                <div className="font-semibold">{client.name}</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {client.count} report{client.count === 1 ? "" : "s"}
                  {client.lastReport ? ` · last ${client.lastReport}` : ""}
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
