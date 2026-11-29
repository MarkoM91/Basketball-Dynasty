import { useEffect, useState } from 'react';
import type { NbaPlayerRow, NbaTeamRow } from '../data/nbaContracts';

export type { NbaPlayerRow, NbaTeamRow };

interface NbaData {
  teams: NbaTeamRow[];
  date: string;
  coverage: { players: number; withSalary: number };
}

let cache: Promise<NbaData> | null = null;

/** Real rosters load on demand (a separate chunk), never in the prerendered HTML. */
export function useNbaData(): NbaData | null {
  const [data, setData] = useState<NbaData | null>(null);
  useEffect(() => {
    cache ??= import('../data/nbaContracts').then((m) => ({ teams: m.NBA_TEAMS, date: m.NBA_DATA_DATE, coverage: m.NBA_DATA_COVERAGE }));
    let live = true;
    cache.then((d) => live && setData(d)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return data;
}

export function teamPayroll(team: NbaTeamRow): { known: number; missing: number } {
  return {
    known: team.players.reduce((s, p) => s + (p.s ?? 0), 0),
    missing: team.players.filter((p) => p.s === null).length,
  };
}

export function formatDataDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

export function NbaTeamPicker({
  data,
  value,
  onPick,
  label = 'Pick a real NBA team',
}: {
  data: NbaData | null;
  value: string;
  onPick: (team: NbaTeamRow | null) => void;
  label?: string;
}) {
  return (
    <label className="tc-field">
      <span>{label}</span>
      <select
        className="tc-select"
        value={value}
        disabled={!data}
        onChange={(e) => onPick(data?.teams.find((t) => t.a === e.target.value) ?? null)}
      >
        <option value="">{data ? 'Choose a team…' : 'Loading teams…'}</option>
        {data?.teams.map((t) => (
          <option key={t.a} value={t.a}>{t.t}</option>
        ))}
      </select>
    </label>
  );
}

const parseM = (v: string) => {
  const n = Number.parseFloat(v.replace(/[$,m\s]/gi, ''));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 1_000_000) : 0;
};

/** Payroll from the listed salaries plus whatever the user typed for the missing ones. */
export function payrollWithEntries(team: NbaTeamRow, entries: Record<string, string>): { total: number; stillMissing: string[] } {
  let total = 0;
  const stillMissing: string[] = [];
  for (const p of team.players) {
    if (p.s !== null) total += p.s;
    else {
      const typed = parseM(entries[p.n] ?? '');
      if (typed) total += typed;
      else stillMissing.push(p.n);
    }
  }
  return { total, stillMissing };
}

/**
 * The players the data has no salary for. Each needs a number before the tool gives a verdict
 * (or the user types the team's real payroll instead).
 */
export function MissingSalaries({
  team,
  entries,
  onChange,
}: {
  team: NbaTeamRow;
  entries: Record<string, string>;
  onChange: (name: string, value: string) => void;
}) {
  const missing = team.players.filter((p) => p.s === null);
  if (!missing.length) return null;
  const left = missing.filter((p) => !parseM(entries[p.n] ?? '')).length;
  return (
    <div className="tc-missing">
      <p className="tc-missing-head">
        <strong>Salary needed</strong>
        <span>{left ? `${left} of ${missing.length} left` : 'All filled in'}</span>
      </p>
      <p className="tc-hint">
        Our data has no salary for these players. Enter each one in $M (from Spotrac, Hoops Rumors or
        the team's reporting), or type the team's real payroll above instead.
      </p>
      {missing.map((p) => (
        <label key={p.n} className="tc-missing-row">
          <span>{p.n}</span>
          <input
            inputMode="decimal"
            placeholder="$M"
            aria-label={`${p.n} salary in millions`}
            value={entries[p.n] ?? ''}
            onChange={(e) => onChange(p.n, e.target.value)}
          />
        </label>
      ))}
    </div>
  );
}

/** One honest line about where the numbers come from and what is missing. */
export function DataNote({ data, team }: { data: NbaData | null; team?: NbaTeamRow | null }) {
  if (!data) return null;
  const missing = team ? teamPayroll(team).missing : 0;
  return (
    <p className="tc-hint">
      Rosters and salaries from ESPN's public roster feed, {formatDataDate(data.date)}.
      {team && missing > 0
        ? ` ${missing} ${team.t} ${missing === 1 ? 'player has' : 'players have'} no salary listed. Fill them in below, or type the team's real payroll.`
        : ' Edit any number you know better.'}
    </p>
  );
}
