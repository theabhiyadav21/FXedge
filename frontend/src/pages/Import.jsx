import clsx from "clsx";
import { CheckCircle2, Download, FileUp, UploadCloud } from "lucide-react";
import { useRef, useState } from "react";
import { Badge, Card, ErrorNote, PageHeader, Stat } from "../components/ui";
import { useAccounts } from "../context/AccountContext";
import api, { apiError } from "../lib/api";
import { dateTime, money, rMultiple, signedMoney, toneForValue } from "../lib/format";

const TEMPLATE = `Symbol,Type,Volume,Open Price,Close Price,Open Time,Close Time,SL,TP,Profit
EURUSD,buy,0.50,1.08500,1.09120,2026-05-12 08:15:00,2026-05-12 11:40:00,1.08200,1.09200,310.00
XAUUSD,sell,0.20,2340.50,2331.20,2026-05-13 14:05:00,2026-05-13 16:22:00,2346.00,2325.00,186.00
`;

export default function ImportPage() {
  const { accounts, account, selectedId, selectAccount, refresh } = useAccounts();
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);

  const pick = (event) => {
    const selected = event.target.files?.[0];
    if (selected) {
      setFile(selected);
      setResult(null);
      setError("");
    }
  };

  const drop = (event) => {
    event.preventDefault();
    setDragging(false);
    const selected = event.dataTransfer.files?.[0];
    if (selected) {
      setFile(selected);
      setResult(null);
      setError("");
    }
  };

  const upload = async () => {
    if (!file || !selectedId) return;
    setBusy(true);
    setError("");
    const body = new FormData();
    body.append("account_id", selectedId);
    body.append("file", file);
    try {
      const { data } = await api.post("/import/csv", body);
      setResult(data);
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      await refresh();
    } catch (requestError) {
      setError(apiError(requestError));
    } finally {
      setBusy(false);
    }
  };

  const downloadTemplate = () => {
    const blob = new Blob([TEMPLATE], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "fxedge-import-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="data pipeline"
        title="CSV Import"
        description="Bring in broker history from MT4, MT5, cTrader or any spreadsheet. Columns are auto-detected."
        actions={<button onClick={downloadTemplate} className="btn-ghost"><Download className="h-4 w-4" /> Template</button>}
      />

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Card>
          <div
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={drop}
            onClick={() => inputRef.current?.click()}
            className={clsx(
              "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition",
              dragging
                ? "border-neon-400/60 bg-neon-400/[0.06]"
                : "border-white/10 bg-white/[0.015] hover:border-neon-400/30"
            )}
          >
            <span className="grid h-14 w-14 place-items-center rounded-2xl border border-neon-400/25 bg-neon-400/10">
              <UploadCloud className="h-6 w-6 text-neon-300" strokeWidth={1.6} />
            </span>
            <p className="mt-4 font-display text-sm font-medium text-slate-200">
              {file ? file.name : "Drop a CSV file here"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {file ? `${(file.size / 1024).toFixed(1)} KB ready to import` : "or click to browse · max 5 MB"}
            </p>
            <input ref={inputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={pick} />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="label">Target account</span>
              <select className="field" value={selectedId || ""} onChange={(event) => selectAccount(Number(event.target.value))}>
                {accounts.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
            <div className="flex items-end">
              <button onClick={upload} className="btn-primary w-full" disabled={!file || busy}>
                <FileUp className="h-4 w-4" />
                {busy ? "Importing…" : "Import trades"}
              </button>
            </div>
          </div>

          <div className="mt-3"><ErrorNote message={error} /></div>

          <div className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
            <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Recognised columns</p>
            <p className="mt-1.5 font-mono text-[10px] leading-relaxed text-slate-500">
              symbol / pair · type / direction · volume / lots · price / open price · close price · open time ·
              close time · sl · tp · profit / p&l
            </p>
            <p className="mt-2 text-[10px] leading-relaxed text-slate-600">
              Duplicates (same symbol, open time and entry price) are skipped. P&L and R-multiple are
              computed automatically when missing.
            </p>
          </div>
        </Card>

        <div className="space-y-4">
          {result ? (
            <>
              <div className="grid grid-cols-3 gap-2">
                <Stat label="Imported" value={result.imported} tone="profit" />
                <Stat label="Duplicates" value={result.duplicates} />
                <Stat label="Skipped" value={result.skipped} tone={result.skipped ? "loss" : "default"} />
              </div>
              <Card>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-profit" />
                  <p className="text-sm font-medium text-slate-200">Import complete</p>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Detected {Object.keys(result.columns || {}).length} columns. Showing the first {result.items.length} rows.
                </p>
                <div className="mt-3 max-h-[300px] overflow-y-auto">
                  <table className="w-full text-[11px]">
                    <thead className="sticky top-0 bg-ink-950/90 backdrop-blur">
                      <tr>
                        <th className="table-head py-2">Symbol</th>
                        <th className="table-head py-2">Side</th>
                        <th className="table-head py-2">R</th>
                        <th className="table-head py-2 text-right">P&L</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.items.map((trade) => (
                        <tr key={trade.id} className="border-t border-white/[0.05]">
                          <td className="py-1.5 font-mono text-slate-200">{trade.symbol}</td>
                          <td className="py-1.5">
                            <Badge tone={trade.direction === "long" ? "profit" : "loss"}>{trade.direction}</Badge>
                          </td>
                          <td className={clsx("py-1.5 font-mono", toneForValue(trade.r_multiple))}>{rMultiple(trade.r_multiple)}</td>
                          <td className={clsx("py-1.5 text-right font-mono", toneForValue(trade.pnl))}>
                            {trade.pnl === null ? "—" : signedMoney(trade.pnl)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {result.errors?.length > 0 && (
                  <div className="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/[0.07] p-2 text-[10px] text-amber-200">
                    {result.errors.map((message, index) => <p key={index}>{message}</p>)}
                  </div>
                )}
              </Card>
            </>
          ) : (
            <Card className="flex h-full min-h-[260px] flex-col justify-center">
              <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Import target</p>
              <p className="mt-2 font-display text-xl font-semibold text-white">{account?.name || "No account"}</p>
              <p className="mt-1 text-xs text-slate-500">
                Equity {money(account?.balance || 0, account?.currency)} · {account?.open_trades || 0} open positions
              </p>
              <div className="mt-4 space-y-2 text-[11px] text-slate-500">
                {[
                  ["Step 1", "Export history from your broker as CSV"],
                  ["Step 2", "Drop the file and confirm the account"],
                  ["Step 3", "Import — analytics update instantly"],
                ].map(([step, text]) => (
                  <div key={step} className="flex items-center gap-3 rounded-lg border border-white/[0.05] px-3 py-2">
                    <span className="font-mono text-[9px] uppercase tracking-wider text-neon-400">{step}</span>
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>

      {result?.items?.length > 0 && (
        <p className="font-mono text-[10px] text-slate-600">
          Last import {dateTime(result.imported_at)}
        </p>
      )}
    </div>
  );
}
