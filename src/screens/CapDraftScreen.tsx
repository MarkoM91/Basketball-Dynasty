import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LandingFooter, LandingHeader } from '../components/LandingChrome';
import { NbaToolsNav } from '../components/NbaToolsNav';
import { CAP_DRAFT_FAQ } from '../content/capTools';
import { CAP_DRAFT_PLAYERS } from '../data/nbaToolData';
import {
  BUDGET, LINEUP, bestLineup, dailyPool, grade, lineupOf, puzzleNumber, shareText,
  type CapPlayer, type Slot,
} from '../engine/capDraft';
import { PUBLIC_PAGES, SITE_URL } from '../seo';

const STORE_KEY = 'cap-draft-v1';
const SLOT_NAME: Record<Slot, string> = { G: 'Guards', F: 'Forwards', C: 'Center' };
const money = (n: number) => `$${(n / 1_000_000).toFixed(1)}M`;
/** "Jaime Jaquez Jr." → "Jaquez" (suffixes aren't surnames). */
const surname = (name: string) => name.split(' ').filter((w) => !/^(jr\.?|sr\.?|ii|iii|iv)$/i.test(w)).slice(-1)[0] ?? name;

interface Saved {
  day: number;
  picks: string[];
  streak: number;
  lastDay: number;
}

function load(): Saved | null {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}

function save(s: Saved) {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* private mode: the game still works, it just won't remember */
  }
}

export function CapDraftScreen() {
  const page = PUBLIC_PAGES['/cap-draft'];
  const today = puzzleNumber();
  // Practice puzzles use a random seed and don't touch the daily result or streak.
  const [practiceSeed, setPracticeSeed] = useState<number | null>(null);
  const seed = practiceSeed ?? today;
  const pool = useMemo(() => dailyPool(CAP_DRAFT_PLAYERS as CapPlayer[], seed), [seed]);
  const best = useMemo(() => bestLineup(pool), [pool]);
  const [picks, setPicks] = useState<CapPlayer[]>([]);
  const [locked, setLocked] = useState(false);
  const [streak, setStreak] = useState(0);
  const [copied, setCopied] = useState(false);

  // Restore today's finished puzzle (per-viewer convenience only).
  useEffect(() => {
    const s = load();
    if (!s) return;
    const all = [...pool.G, ...pool.F, ...pool.C];
    setStreak(s.lastDay >= today - 1 ? s.streak : 0);
    if (s.day === today && practiceSeed === null) {
      const restored = s.picks.map((n) => all.find((p) => p.n === n)).filter((p): p is CapPlayer => Boolean(p));
      if (restored.length === 5) {
        setPicks(restored);
        setLocked(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today]);

  const mine = lineupOf(picks);
  const over = mine.salary > BUDGET;
  const need = (slot: Slot) => LINEUP.filter((s) => s === slot).length;
  const full = picks.length === 5;

  const toggle = (p: CapPlayer) => {
    if (locked) return;
    // Functional update: fast taps never read a stale lineup.
    setPicks((prev) => {
      if (prev.some((x) => x.n === p.n)) return prev.filter((x) => x.n !== p.n);
      const slot = p.p as Slot;
      const sameSlot = prev.filter((x) => x.p === slot);
      // Position full: the newest pick there makes way for this one.
      if (sameSlot.length >= need(slot)) return [...prev.filter((x) => x !== sameSlot[sameSlot.length - 1]), p];
      return [...prev, p];
    });
  };

  const lockIn = () => {
    if (!full || over) return;
    setLocked(true);
    if (practiceSeed === null) {
      const prev = load();
      const nextStreak = prev && prev.lastDay === today - 1 ? prev.streak + 1 : prev?.lastDay === today ? prev.streak : 1;
      setStreak(nextStreak);
      save({ day: today, picks: picks.map((p) => p.n), streak: nextStreak, lastDay: today });
    }
  };

  const share = async () => {
    if (!best) return;
    const text = shareText(practiceSeed === null ? today : 0, mine, best, `${SITE_URL}/cap-draft`);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      window.prompt('Copy your score', text);
    }
  };

  const practice = () => {
    setPracticeSeed(1_000 + Math.floor(Math.random() * 1_000_000));
    setPicks([]);
    setLocked(false);
    setCopied(false);
  };

  const pct = best ? mine.score / best.score : 0;
  const g = grade(pct);
  const bestNames = new Set(best?.players.map((p) => p.n));

  return (
    <div className="landing-page guide-page">
      <div className="bg-mesh" aria-hidden="true" />
      <div className="bg-grain" aria-hidden="true" />
      <LandingHeader logoLinksHome={false} />

      <main className="guide-main tc-main">
        <p className="eyebrow">{practiceSeed === null ? `Daily puzzle #${today}` : 'Practice puzzle'}{streak > 1 ? ` · 🔥 ${streak}-day streak` : ''}</p>
        <h1 className="title-lg">{page.h1}</h1>
        <p className="body guide-lead">
          Pick 2 guards, 2 forwards and a center. Stay under {money(BUDGET)}. Highest total rating wins.
        </p>

        <section className={`cd-lineup panel ${over ? 'is-over' : ''}`} aria-live="polite">
          <div className="cd-budget">
            <span>{money(mine.salary)} of {money(BUDGET)}</span>
            <strong>{over ? `${money(mine.salary - BUDGET)} over` : `${money(BUDGET - mine.salary)} left`}</strong>
          </div>
          <div className="cd-budget-bar"><span style={{ width: `${Math.min(100, (mine.salary / BUDGET) * 100)}%` }} /></div>
          <ul className="cd-slots">
            {LINEUP.map((slot, i) => {
              const p = picks.filter((x) => x.p === slot)[LINEUP.slice(0, i).filter((s) => s === slot).length];
              return (
                <li key={i} className={p ? 'is-filled' : ''}>
                  <span className="cd-slot-pos">{slot}</span>
                  <span className="cd-slot-name">{p ? surname(p.n) : '—'}</span>
                  <span className="cd-slot-ovr">{p ? p.o : ''}</span>
                </li>
              );
            })}
          </ul>
          <div className="cd-total">
            <span>Team rating</span>
            <strong>{mine.score}</strong>
          </div>
          {!locked && (
            <button type="button" className="btn btn-primary" disabled={!full || over} onClick={lockIn}>
              {!full ? `Pick ${5 - picks.length} more` : over ? 'Over the budget' : 'Lock in lineup'}
            </button>
          )}
        </section>

        {locked && best && (
          <section className="tc-result panel is-ok cd-result">
            <p className="eyebrow">Your result</p>
            <p className="lt-big">{g.emoji} {mine.score}<small> / {best.score}</small></p>
            <p className="tc-verdict-reason">{g.label}: {Math.round(pct * 100)}% of the best possible lineup.</p>
            <p className="cd-squares" aria-label="Your picks compared with the best lineup">
              {picks.map((p) => (bestNames.has(p.n) ? '🟩' : '🟨')).join('')}
            </p>
            <p className="tc-hint">
              Best lineup ({money(best.salary)}): {best.players.map((p) => `${p.n} (${p.o})`).join(', ')}.
            </p>
            <div className="tc-actions">
              <button type="button" className="btn btn-primary" onClick={share}>{copied ? 'Copied' : 'Share score'}</button>
              <button type="button" className="btn btn-ghost" onClick={practice}>Play a practice puzzle</button>
            </div>
            {practiceSeed === null && <p className="tc-hint">A new puzzle unlocks at midnight UTC.</p>}
          </section>
        )}

        {(['G', 'F', 'C'] as Slot[]).map((slot) => (
          <section key={slot} className="tc-side panel" aria-label={SLOT_NAME[slot]}>
            <p className="eyebrow">{SLOT_NAME[slot]} · pick {need(slot)}</p>
            <ul className="cd-pool">
              {pool[slot].map((p) => {
                const picked = picks.some((x) => x.n === p.n);
                const reveal = locked && bestNames.has(p.n);
                return (
                  <li key={p.n}>
                    <button type="button" className={`cd-card ${picked ? 'is-picked' : ''} ${reveal ? 'is-best' : ''}`} onClick={() => toggle(p)} disabled={locked} aria-pressed={picked}>
                      <span className="cd-card-name"><strong>{p.n}</strong><small>{p.a}</small></span>
                      <span className="cd-card-salary">{money(p.s)}</span>
                      <span className="cd-card-ovr">{p.o}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

        <section className="guide-faq" aria-labelledby="cd-faq-title">
          <h2 id="cd-faq-title" className="title-md landing-seo-title">Cap Draft FAQ</h2>
          <div className="landing-faq-list">
            {CAP_DRAFT_FAQ.map((item) => (
              <details key={item.question} className="landing-faq-item">
                <summary>{item.question}</summary>
                <p className="body landing-faq-answer">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <NbaToolsNav current="/cap-draft" />

        <div className="guide-cta panel panel-accent">
          <p className="eyebrow">Like building under the cap?</p>
          <p className="body" style={{ marginTop: 8 }}>
            Basketball Dynasty is a free basketball GM game: a whole franchise, a real salary cap,
            trades, the draft and an owner who expects wins.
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
