import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LandingFooter, LandingHeader } from '../components/LandingChrome';
import { NbaToolsNav } from '../components/NbaToolsNav';
import { PERFECT_SEASON_FAQ } from '../content/capTools';
import { NBA_ROSTERS, NBA_TEAMS } from '../data/nbaToolData';
import type { AllTimePool } from '../data/allTimePools';
import {
  OUT_OF_POSITION, SLOTS, dayNumber, pickSquare, playSeason, posKind, realTeamStrength, seasonGrade, slotRating, spinAllTime,
  spinTeams, type Pick, type RosterPlayer, type Season,
} from '../engine/perfectSeason';
import { PUBLIC_PAGES, SITE_URL } from '../seo';

type Era = 'today' | 'alltime';
type Mode = 'daily' | 'unlimited';
const STORE_KEYS: Record<Era, string> = { today: 'perfect-season-v1', alltime: 'perfect-season-alltime-v1' };
const teamName = (a: string) => NBA_TEAMS.find((t) => t.a === a)?.t ?? a;
const OPPONENTS = NBA_TEAMS.map((t) => ({ a: t.a, strength: realTeamStrength(NBA_ROSTERS[t.a] ?? []) }));

/** A rated player; all-time players also carry the season (start year) the rating comes from. */
type Player = RosterPlayer & { y?: number };

/** One spin: a team (today) or a franchise in one decade (all-time). */
interface Spin {
  /** Short tag for the lineup board, e.g. "CHI" or "CHI '90s". */
  tag: string;
  label: string;
  roster: Player[];
}

interface Saved {
  day: number;
  /** r: the round the player was taken in (older saves have only `team`). */
  picks: { slot: number; n: string; team: string; r?: number }[];
  streak: number;
  lastDay: number;
}

function load(era: Era): Saved | null {
  try {
    const raw = window.localStorage.getItem(STORE_KEYS[era]);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}

function save(era: Era, s: Saved) {
  try {
    window.localStorage.setItem(STORE_KEYS[era], JSON.stringify(s));
  } catch {
    /* private mode: still playable, just not remembered */
  }
}

const decadeLabel = (d: number) => `${d}s`;
const seasonLabel = (y: number) => `${y}-${String((y + 1) % 100).padStart(2, '0')}`;

function todaySpins(seed: number): Spin[] {
  return spinTeams(NBA_TEAMS.map((t) => t.a), seed).map((a) => ({ tag: a, label: teamName(a), roster: (NBA_ROSTERS[a] ?? []).slice(0, 12) }));
}

function allTimeSpins(pools: AllTimePool[], seed: number): Spin[] {
  return spinAllTime(pools, seed).map((p) => ({ tag: `${p.f} '${String(p.d).slice(2)}s`, label: `${decadeLabel(p.d)} ${p.t}`, roster: p.r }));
}

/** His own position, if one is open. */
function exactSlot(player: RosterPlayer, open: number[]): number | null {
  return open.find((i) => SLOTS[i].kind === posKind(player.p)) ?? null;
}

/** Best rating he could have in any open slot (for the list). */
function bestOpenRating(player: RosterPlayer, open: number[]): number {
  return Math.max(...open.map((i) => slotRating(player, SLOTS[i].kind)));
}

const surname = (n: string) => n.split(' ').filter((w) => !/^(jr\.?|sr\.?|ii|iii|iv)$/i.test(w)).slice(-1)[0];

export function PerfectSeasonScreen() {
  const page = PUBLIC_PAGES['/82-0-challenge'];
  const today = dayNumber();
  const [era, setEra] = useState<Era>('today');
  const [mode, setMode] = useState<Mode>('daily');
  const [seed, setSeed] = useState(today);
  const [pools, setPools] = useState<AllTimePool[] | null>(null);
  const spins = useMemo<Spin[]>(
    () => (era === 'today' ? todaySpins(seed) : pools ? allTimeSpins(pools, seed) : []),
    [era, seed, pools],
  );
  const [picks, setPicks] = useState<Pick[]>([]);
  const [spinning, setSpinning] = useState(false);
  const [spinLabel, setSpinLabel] = useState('');
  const [revealed, setRevealed] = useState(0);
  const [season, setSeason] = useState<Season | null>(null);
  const [streak, setStreak] = useState(0);
  const [copied, setCopied] = useState(false);
  /** A player who doesn't fit an open position: the user chooses where he plays. */
  const [placing, setPlacing] = useState<Player | null>(null);

  const round = picks.length;
  const current = revealed > round ? spins[round] : null;
  const open = SLOTS.map((_, i) => i).filter((i) => !picks.some((p) => p.slot === i));
  const taken = new Set(picks.map((p) => p.player.n));
  const loading = era === 'alltime' && !pools;

  // Today's daily game, once played, stays played (switching modes can't replay it).
  const restoreDaily = (forEra: Era, forSpins: Spin[]): boolean => {
    const s = load(forEra);
    setStreak(s && s.lastDay >= today - 1 ? s.streak : 0);
    if (!s || s.day !== today || !forSpins.length) return false;
    const restored = s.picks
      .map((p, i) => {
        const r = p.r ?? i;
        const roster = forEra === 'today' && p.r === undefined ? NBA_ROSTERS[p.team] ?? [] : forSpins[r]?.roster ?? [];
        const player = roster.find((x) => x.n === p.n);
        return player ? { slot: p.slot, player, team: p.team } : null;
      })
      .filter((p): p is Pick => Boolean(p));
    if (restored.length !== SLOTS.length) return false;
    setPicks(restored);
    setRevealed(SLOTS.length);
    setSeason(playSeason(restored, OPPONENTS, today));
    return true;
  };

  useEffect(() => {
    restoreDaily('today', todaySpins(today));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const spin = () => {
    if (spinning || current || round >= SLOTS.length || !spins.length) return;
    setSpinning(true);
    const names = era === 'today' ? NBA_TEAMS.map((t) => t.t) : (pools ?? []).map((p) => `${decadeLabel(p.d)} ${p.t}`);
    let ticks = 0;
    const id = window.setInterval(() => {
      ticks += 1;
      setSpinLabel(names[Math.floor(Math.random() * names.length)]);
      if (ticks >= 12) {
        window.clearInterval(id);
        setSpinning(false);
        setRevealed(round + 1);
      }
    }, 70);
  };

  const place = (player: Player, slot: number) => {
    if (!current) return;
    setPlacing(null);
    setPicks((prev) => (prev.length === round ? [...prev, { slot, player, team: current.tag }] : prev));
  };
  const choose = (player: Player) => {
    if (taken.has(player.n)) return;
    const slot = exactSlot(player, open);
    if (slot !== null) place(player, slot);
    else setPlacing(player);
  };

  const playIt = () => {
    const s = playSeason(picks, OPPONENTS, seed);
    setSeason(s);
    if (mode === 'daily') {
      const prev = load(era);
      const nextStreak = prev && prev.lastDay === today - 1 ? prev.streak + 1 : prev?.lastDay === today ? prev.streak : 1;
      setStreak(nextStreak);
      save(era, { day: today, picks: picks.map((p, r) => ({ slot: p.slot, n: p.player.n, team: p.team, r })), streak: nextStreak, lastDay: today });
    }
  };

  const reset = (nextEra: Era, nextMode: Mode, loadedPools: AllTimePool[] | null = pools) => {
    const nextSeed = nextMode === 'daily' ? today : 10_000 + Math.floor(Math.random() * 1_000_000);
    setEra(nextEra);
    setMode(nextMode);
    setSeed(nextSeed);
    setPicks([]);
    setRevealed(0);
    setSeason(null);
    setCopied(false);
    setPlacing(null);
    setStreak(0);
    if (nextMode === 'daily') {
      const nextSpins = nextEra === 'today' ? todaySpins(nextSeed) : loadedPools ? allTimeSpins(loadedPools, nextSeed) : [];
      restoreDaily(nextEra, nextSpins);
    }
  };

  const switchEra = (nextEra: Era) => {
    if (nextEra === era) return;
    if (nextEra === 'alltime' && !pools) {
      setEra('alltime');
      setPicks([]);
      setRevealed(0);
      setSeason(null);
      import('../data/allTimePools').then((m) => {
        setPools(m.ALL_TIME_POOLS);
        reset('alltime', mode, m.ALL_TIME_POOLS);
      });
      return;
    }
    reset(nextEra, mode);
  };

  const share = async () => {
    if (!season) return;
    const ordered = [...picks].sort((a, b) => a.slot - b.slot);
    const squares = ordered.map((p) => pickSquare(slotRating(p.player, SLOTS[p.slot].kind))).join('');
    const g = seasonGrade(season.wins);
    const name = era === 'alltime' ? '82-0 Challenge All-time' : '82-0 Challenge';
    const head = mode === 'daily' ? `🏀 ${name} #${today}` : `🏀 ${name}`;
    const text = `${head}: ${season.wins}-${season.losses} ${g.emoji}\n${squares}\n${SITE_URL}/82-0-challenge`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      window.prompt('Copy your result', text);
    }
  };

  const ordered = SLOTS.map((s, i) => ({ s, i, pick: picks.find((p) => p.slot === i) }));
  const lossesByTeam = season
    ? Object.entries(season.lostTo.reduce<Record<string, number>>((m, a) => ({ ...m, [a]: (m[a] ?? 0) + 1 }), {}))
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
    : [];
  const grade = season ? seasonGrade(season.wins) : null;

  return (
    <div className="landing-page guide-page">
      <div className="bg-mesh" aria-hidden="true" />
      <div className="bg-grain" aria-hidden="true" />
      <LandingHeader logoLinksHome={false} />

      <main className="guide-main tc-main">
        <p className="eyebrow">
          {era === 'alltime' ? 'All-time · ' : ''}{mode === 'daily' ? `Daily challenge #${today}` : 'Unlimited'}{streak > 1 ? ` · 🔥 ${streak}-day streak` : ''}
        </p>
        <h1 className="title-lg">{page.h1}</h1>
        <p className="body guide-lead">
          {era === 'alltime'
            ? 'Spin six franchises, each in a random decade. Take one player from each, rated on his best season there, to fill two guards, two forwards, a center and a sixth man. Then play 82 games against the real 2026-27 league.'
            : 'Spin six NBA teams. Take one real player from each to fill two guards, two forwards, a center and a sixth man. Then play 82 games against the real 2026-27 league.'}
        </p>

        <div className="seg tc-seg" role="radiogroup" aria-label="Players">
          <button type="button" role="radio" aria-checked={era === 'today'} className={era === 'today' ? 'is-on' : ''} onClick={() => switchEra('today')}>
            Today<small>2026-27 rosters</small>
          </button>
          <button type="button" role="radio" aria-checked={era === 'alltime'} className={era === 'alltime' ? 'is-on' : ''} onClick={() => switchEra('alltime')}>
            All-time<small>Team + decade</small>
          </button>
        </div>
        <div className="seg tc-seg" role="radiogroup" aria-label="Mode">
          <button type="button" role="radio" aria-checked={mode === 'daily'} className={mode === 'daily' ? 'is-on' : ''} onClick={() => reset(era, 'daily')} disabled={loading}>
            Daily<small>Same spins for everyone</small>
          </button>
          <button type="button" role="radio" aria-checked={mode === 'unlimited'} className={mode === 'unlimited' ? 'is-on' : ''} onClick={() => reset(era, 'unlimited')} disabled={loading}>
            Unlimited<small>New spins every game</small>
          </button>
        </div>

        <section className="ps-board panel" aria-label="Your team">
          <ul className="ps-slots">
            {ordered.map(({ s, i, pick }) => (
              <li key={i} className={pick ? 'is-filled' : ''}>
                <span className="ps-slot-pos">{s.label}</span>
                {pick ? (
                  <>
                    <strong>{surname(pick.player.n)}</strong>
                    <span className="ps-slot-ovr">{slotRating(pick.player, s.kind)}</span>
                    <small>{pick.team}</small>
                  </>
                ) : (
                  <span className="ps-slot-empty">—</span>
                )}
              </li>
            ))}
          </ul>
          <p className="tc-hint">Round {Math.min(round + 1, SLOTS.length)} of {SLOTS.length}. A player outside his position loses {OUT_OF_POSITION} points.</p>
        </section>

        {!season && round < SLOTS.length && (
          <section className="tc-side panel ps-spin" aria-live="polite">
            {loading ? (
              <p className="ps-spin-label">Loading every decade…</p>
            ) : current ? (
              <>
                <p className="eyebrow">Round {round + 1}: pick one player</p>
                <h2 className="title-md">{current.label}</h2>
                {placing ? (
                  <div className="ps-place">
                    <p className="tc-verdict-reason">
                      No open {posKind(placing.p)} spot for <strong>{placing.n}</strong>. Where should he play?
                    </p>
                    <div className="tc-actions">
                      {open.map((i) => (
                        <button key={i} type="button" className="btn btn-secondary" onClick={() => place(placing, i)}>
                          {SLOTS[i].label === '6th' ? 'Sixth man' : SLOTS[i].label} · {slotRating(placing, SLOTS[i].kind)}
                        </button>
                      ))}
                      <button type="button" className="btn btn-ghost" onClick={() => setPlacing(null)}>Pick someone else</button>
                    </div>
                  </div>
                ) : (
                  <ul className="cd-pool">
                    {current.roster.map((p) => {
                      const fits = exactSlot(p, open) !== null;
                      const already = taken.has(p.n);
                      const when = p.y !== undefined && era === 'alltime' ? ` · ${seasonLabel(p.y)}` : '';
                      return (
                        <li key={p.n}>
                          <button type="button" className="cd-card" onClick={() => choose(p)} disabled={already}>
                            <span className="cd-card-name">
                              <strong>{p.n}</strong>
                              <small>
                                {p.p}{when} · {already ? 'already on your team' : fits ? `fills ${posKind(p.p)}` : `no ${posKind(p.p)} spot open`}
                              </small>
                            </span>
                            <span className="cd-card-salary" />
                            <span className="cd-card-ovr">{fits ? p.o : bestOpenRating(p, open)}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            ) : (
              <>
                <p className="ps-spin-label">{spinning ? spinLabel : round === 0 ? 'Ready?' : 'Next team…'}</p>
                <button type="button" className="btn btn-primary ps-spin-btn" onClick={spin} disabled={spinning}>
                  {spinning ? 'Spinning…' : round === 0 ? 'Spin your first team' : `Spin team ${round + 1}`}
                </button>
              </>
            )}
          </section>
        )}

        {!season && round >= SLOTS.length && (
          <section className="tc-side panel">
            <p className="eyebrow">Your six are set</p>
            <button type="button" className="btn btn-primary ps-spin-btn" onClick={playIt}>Play the 82-game season</button>
          </section>
        )}

        {season && grade && (
          <section className="tc-result panel is-ok" aria-live="polite">
            <p className="eyebrow">Final record</p>
            <p className="lt-big">{grade.emoji} {season.wins}-{season.losses}</p>
            <p className="tc-verdict-reason">{grade.label}{season.wins === 82 ? '. Nobody has ever done that in the NBA.' : '.'}</p>
            {lossesByTeam.length > 0 && (
              <p className="tc-hint">
                Losses: {lossesByTeam.map(([a, n]) => `${teamName(a)}${n > 1 ? ` ×${n}` : ''}`).join(', ')}
                {season.lostTo.length > lossesByTeam.reduce((s, [, n]) => s + n, 0) ? ', and more' : ''}.
              </p>
            )}
            <p className="cd-squares">{[...picks].sort((a, b) => a.slot - b.slot).map((p) => pickSquare(slotRating(p.player, SLOTS[p.slot].kind))).join('')}</p>
            <div className="tc-actions">
              <button type="button" className="btn btn-primary" onClick={share}>{copied ? 'Copied' : 'Share result'}</button>
              <button type="button" className="btn btn-ghost" onClick={() => reset(era, 'unlimited')}>Play again (unlimited)</button>
              {era === 'today' && (
                <button type="button" className="btn btn-ghost" onClick={() => switchEra('alltime')}>Try All-time</button>
              )}
            </div>
            {mode === 'daily' && <p className="tc-hint">A new daily challenge starts at midnight UTC.</p>}
          </section>
        )}

        <section className="guide-faq" aria-labelledby="ps-faq-title">
          <h2 id="ps-faq-title" className="title-md landing-seo-title">82-0 Challenge FAQ</h2>
          <div className="landing-faq-list">
            {PERFECT_SEASON_FAQ.map((item) => (
              <details key={item.question} className="landing-faq-item">
                <summary>{item.question}</summary>
                <p className="body landing-faq-answer">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <NbaToolsNav current="/82-0-challenge" />

        <div className="guide-cta panel panel-accent">
          <p className="eyebrow">Want a whole franchise?</p>
          <p className="body" style={{ marginTop: 8 }}>
            Basketball Dynasty is a free basketball GM game: build a roster through trades, the draft
            and free agency, then try to win it all before your owner runs out of patience.
          </p>
          <div className="compare-cta-row">
            <Link to="/start" className="btn btn-primary">Play free</Link>
          </div>
        </div>
      </main>

      <LandingFooter logoLinksHome={false} />
    </div>
  );
}
