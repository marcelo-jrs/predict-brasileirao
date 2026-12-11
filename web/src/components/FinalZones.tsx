import { getDict, type Lang } from "@/lib/i18n";
import type { Meta, TableRow } from "@/lib/types";

import { TeamName } from "./TeamName";

/** Champion, Libertadores places and relegated teams of a finished season. */
export function FinalZones({ lang, meta, table }: { lang: Lang; meta: Meta; table: TableRow[] }) {
  const t = getDict(lang).finished;
  const { libertadores, relegation } = meta.zones;
  const groups = [
    { title: t.champion, rows: table.slice(0, 1), accent: "border-t-amber-500" },
    { title: t.libertadores, rows: table.slice(0, libertadores), accent: "border-t-top" },
    { title: t.relegated, rows: table.slice(table.length - relegation), accent: "border-t-bottom" },
  ];
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {groups.map((g) => (
        <section key={g.title} className={`rounded-xl border border-t-4 border-border bg-surface p-4 ${g.accent}`}>
          <h2 className="mb-3 font-semibold">{g.title}</h2>
          <ul className="space-y-1.5 text-sm">
            {g.rows.map((r) => (
              <li key={r.team} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <span className="tabular w-5 text-right text-muted">{r.position}</span>
                  <TeamName team={r.team} name={meta.teams[r.team]?.name ?? r.team} />
                </span>
                <span className="tabular text-muted">{r.points} pts</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
