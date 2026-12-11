"use client";

import { useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { formatDate, formatShortDate, pct } from "@/lib/format";
import { getDict, type Lang } from "@/lib/i18n";
import type { History, Meta, ModelId, Retrospective, SeasonEvent, TableRow } from "@/lib/types";

import { FinalZones } from "./FinalZones";
import { TeamName } from "./TeamName";

const CHECKPOINTS = [10, 5, 1];
const LINE_COLORS: Record<string, string> = { market: "#10b981", elo: "#3b82f6", poisson: "#f59e0b", table: "#94a3b8" };

function Toggle<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: T[];
  value: T;
  onChange: (v: T) => void;
  label: (v: T) => string;
}) {
  return (
    <div className="inline-flex flex-wrap rounded-lg border border-border p-0.5 text-sm">
      {options.map((o) => (
        <button
          key={String(o)}
          onClick={() => onChange(o)}
          className={`rounded-md px-3 py-1 ${o === value ? "bg-accent text-white" : "text-muted hover:text-foreground"}`}
        >
          {label(o)}
        </button>
      ))}
    </div>
  );
}

export function ReviewView({
  lang,
  meta,
  table,
  retro,
  history,
}: {
  lang: Lang;
  meta: Meta;
  table: TableRow[];
  retro: Retrospective;
  history: Record<ModelId, History>;
}) {
  const t = getDict(lang);
  const r = t.retro;
  const models = meta.models;
  const name = (team: string) => meta.teams[team]?.name ?? team;
  const [event, setEvent] = useState<SeasonEvent>("p_relegation");
  const [rounds, setRounds] = useState(5);

  const eventLabel: Record<SeasonEvent, string> = {
    p_relegation: t.home.relegation,
    p_top6: t.home.libertadores,
    p_title: t.home.titleRace,
  };

  // The last Monday snapshot taken at least `k` rounds before the end
  const nTeams = table.length;
  const totalGames = nTeams * (nTeams - 1);
  const perRound = nTeams / 2;
  const snapshotAt = (model: ModelId, k: number) =>
    history[model].snapshots.filter((s) => s.games <= totalGames - k * perRound).at(-1)!;

  const outcome = new Map(retro.final.map((f) => [f.team, f]));
  const snaps = Object.fromEntries(models.map((m) => [m, snapshotAt(m, rounds)])) as Record<ModelId, ReturnType<typeof snapshotAt>>;
  const rows = retro.final
    .map((f) => ({ team: f.team, happened: f[event], probs: models.map((m) => snaps[m].teams[f.team]?.[event] ?? 0) }))
    .filter((row) => row.happened || Math.max(...row.probs) >= 0.05)
    .sort((a, b) => Number(b.happened) - Number(a.happened) || b.probs[0] - a.probs[0]);

  // Plain-language highlights, from the default (market) model
  const main = meta.default_model;
  const at5 = snapshotAt(main, 5);
  const at1 = snapshotAt(main, 1);
  const relegated = retro.final.filter((f) => f.p_relegation);
  const surprise = [...relegated].sort((a, b) => at5.teams[a.team].p_relegation - at5.teams[b.team].p_relegation)[0];
  const survivor = retro.final
    .filter((f) => !f.p_relegation)
    .sort((a, b) => at1.teams[b.team].p_relegation - at1.teams[a.team].p_relegation)[0];

  // Brier score over the season
  const series = [...models, "table"] as string[];
  const chart = retro.season_brier[models[0]].map((point, i) => ({
    date: point.date,
    ...Object.fromEntries(series.map((s) => [s, retro.season_brier[s][i]?.[event] ?? null])),
  }));
  const average = (s: string) =>
    retro.season_brier[s].reduce((acc, p) => acc + p[event], 0) / retro.season_brier[s].length;
  // Round axis ticks: 0, 0.05, 0.10… (or 0.1 steps for larger errors)
  const maxError = Math.max(...series.flatMap((s) => retro.season_brier[s].map((p) => p[event])));
  const step = maxError > 0.3 ? 0.1 : 0.05;
  const ticks = Array.from({ length: Math.ceil(maxError / step) + 1 }, (_, i) => Math.round(i * step * 100) / 100);
  const seriesName = (s: string) => (s === "table" ? r.table : t.models[s as ModelId].name);

  const board = [...retro.matches.leaderboard].sort((a, b) => a.log_loss - b.log_loss);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold sm:text-3xl">{r.title(retro.season)}</h1>
        <p className="max-w-3xl text-muted">{r.intro}</p>
      </div>

      <FinalZones lang={lang} meta={meta} table={table} />

      <section className="space-y-2 rounded-xl border border-border bg-surface p-4 text-[15px]">
        <p>{r.surprise(name(surprise.team), pct(at5.teams[surprise.team].p_relegation), r.roundsBefore(5))}</p>
        <p>{r.survivor(name(survivor.team), pct(at1.teams[survivor.team].p_relegation), r.roundsBefore(1))}</p>
      </section>

      <section className="rounded-xl border border-border bg-surface p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{r.checkpointsTitle}</h2>
          <Toggle options={["p_relegation", "p_top6", "p_title"] as SeasonEvent[]} value={event} onChange={setEvent} label={(e) => eventLabel[e]} />
        </div>
        <p className="mb-3 text-xs text-muted">{r.checkpointsHelp}</p>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Toggle options={CHECKPOINTS} value={rounds} onChange={setRounds} label={(k) => r.roundsBefore(k)} />
          <span className="text-xs text-muted">{formatDate(snaps[main].date, lang)}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-muted">
              <tr className="border-b border-border">
                <th className="py-2 pr-3">{t.home.team}</th>
                <th className="px-3 py-2">{r.outcome}</th>
                {models.map((m) => (
                  <th key={m} className="px-3 py-2 text-right">
                    {t.models[m].name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.team} className="border-b border-border last:border-0">
                  <td className="py-1.5 pr-3 font-medium">
                    <TeamName team={row.team} name={name(row.team)} />
                    <span className="ml-2 text-xs text-muted">{outcome.get(row.team)?.position}º</span>
                  </td>
                  <td className="px-3 py-1.5">
                    <span
                      className={`rounded px-1.5 py-0.5 text-xs ${
                        row.happened ? (event === "p_relegation" ? "bg-bottom/20" : "bg-top/20") : "text-muted"
                      }`}
                    >
                      {row.happened ? r.happened[event] : r.missed[event]}
                    </span>
                  </td>
                  {row.probs.map((p, i) => (
                    <td key={models[i]} className="tabular px-3 py-1.5 text-right">
                      {pct(p)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{r.brierTitle}</h2>
          <Toggle options={["p_relegation", "p_top6", "p_title"] as SeasonEvent[]} value={event} onChange={setEvent} label={(e) => eventLabel[e]} />
        </div>
        <p className="mb-3 max-w-3xl text-xs text-muted">{r.brierHelp}</p>
        <div className="h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chart} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="date" tickFormatter={(d: string) => formatShortDate(d, lang)} stroke="var(--muted)" fontSize={12} minTickGap={24} />
              <YAxis
                stroke="var(--muted)"
                fontSize={12}
                width={48}
                domain={[0, ticks.at(-1)!]}
                ticks={ticks}
                tickFormatter={(v: number) => v.toFixed(2)}
              />
              <Tooltip
                contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8 }}
                labelFormatter={(d) => formatDate(String(d), lang)}
                formatter={(v, key) => [typeof v === "number" ? v.toFixed(3) : "–", seriesName(String(key))]}
              />
              <Legend formatter={(key) => seriesName(String(key))} />
              {series.map((s) => (
                <Line
                  key={s}
                  type="monotone"
                  dataKey={s}
                  stroke={LINE_COLORS[s]}
                  strokeWidth={2}
                  strokeDasharray={s === "table" ? "5 4" : undefined}
                  dot={false}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <span className="text-muted">{r.seasonAverage}:</span>
          {[...series]
            .sort((a, b) => average(a) - average(b))
            .map((s) => (
              <span key={s} className="tabular">
                <span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: LINE_COLORS[s] }} />
                {seriesName(s)} {average(s).toFixed(3)}
              </span>
            ))}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-4">
        <h2 className="mb-1 font-semibold">{r.matchesTitle(retro.season)}</h2>
        <p className="mb-3 text-xs text-muted">{r.matchesHelp(retro.matches.n)}</p>
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-muted">
            <tr className="border-b border-border">
              <th className="py-2 pr-3">{t.accuracyPage.model}</th>
              <th className="px-3 py-2 text-right">{t.accuracyPage.logLoss}</th>
              <th className="px-3 py-2 text-right">{t.accuracyPage.brier}</th>
            </tr>
          </thead>
          <tbody>
            {board.map((m) => (
              <tr key={m.id} className="border-b border-border last:border-0">
                <td className={`py-1.5 pr-3 ${m.id === "closing_odds" ? "italic" : "font-medium"}`}>
                  {t.accuracyPage.names[m.id] ?? m.id}
                  {m.id === "closing_odds" && <span className="block text-xs text-muted">{t.accuracyPage.benchmark}</span>}
                </td>
                <td className="tabular px-3 py-1.5 text-right">{m.log_loss.toFixed(4)}</td>
                <td className="tabular px-3 py-1.5 text-right">{m.brier.toFixed(4)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <p className="text-xs text-muted">{r.caveat}</p>
    </div>
  );
}
