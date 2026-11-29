import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LandingFooter, LandingHeader } from '../components/LandingChrome';
import { NbaToolsNav } from '../components/NbaToolsNav';
import { LOTTERY_FAQ } from '../content/capTools';
import { NBA_DATA_DATE, NBA_TEAMS } from '../data/nbaToolData';
import { runLottery, simulateOdds, TIER_INFO, tierForSlot, type LotteryEntry } from '../engine/nbaLottery';
import { PUBLIC_PAGES, SITE_URL } from '../seo';

interface Row {
  abbr: string;
  wonLastYear: boolean;
}

const teamName = (abbr: string) => NBA_TEAMS.find((t) => t.a === abbr)?.t ?? abbr;
const pctLabel = (x: number) => `${(x * 100).toFixed(1)}%`;
const dateLabel = new Date(`${NBA_DATA_DATE}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });

/** Default lottery standings: the 16 worst records on the snapshot date, worst first. */
function defaultRows(): Row[] {
  return [...NBA_TEAMS]
    .sort((a, b) => a.w / Math.max(1, a.w + a.l) - b.w / Math.max(1, b.w + b.l) || b.l - a.l || a.t.localeCompare(b.t))
    .slice(0, 16)
    // Washington won the 2026 lottery, so it can't pick first in 2027.
    .map((t) => ({ abbr: t.a, wonLastYear: t.a === 'WSH' || t.a === 'WAS' }));
}

export function LotteryScreen() {
  const page = PUBLIC_PAGES['/draft-lottery-simulator'];
  const [rows, setRows] = useState<Row[]>(defaultRows);
  const [result, setResult] = useState<number[] | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [copied, setCopied] = useState(false);

  const entries: LotteryEntry[] = useMemo(() => rows.map((r, slot) => ({ slot, wonLastYear: r.wonLastYear })), [rows]);
  const simulated = useMemo(() => simulateOdds(entries, 20_000), [entries]);
  // The No. 1 odds are exact (balls ÷ eligible balls); the rest come from the simulation.
  const odds = useMemo(() => {
    const eligibleBalls = entries.filter((e) => !e.wonLastYear).reduce((s, e) => s + TIER_INFO[tierForSlot(e.slot)].balls, 0);
    return simulated.map((o, i) => ({
      ...o,
      first: entries[i].wonLastYear || !eligibleBalls ? 0 : TIER_INFO[tierForSlot(i)].balls / eligibleBalls,
    }));
  }, [simulated, entries]);

  // Reveal like the real broadcast: from pick 16 up to pick 1.
  useEffect(() => {
    if (!result || revealed >= result.length) return;
    const id = window.setTimeout(() => setRevealed((n) => n + 1), revealed < 12 ? 180 : 650);
    return () => window.clearTimeout(id);
  }, [result, revealed]);

  const run = () => {
    setResult(runLottery(entries));
    setRevealed(0);
    setCopied(false);
  };
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= rows.length) return;
    setRows((rs) => {
      const next = [...rs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
    setResult(null);
  };
  const setRow = (i: number, patch: Partial<Row>) => {
    // Picking Washington (2026 lottery winner) switches its no-repeat rule on.
    const auto = patch.abbr ? { wonLastYear: patch.abbr === 'WSH' || patch.abbr === 'WAS' } : {};
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...auto, ...patch } : r)));
    setResult(null);
  };
  const share = async () => {
    if (!result) return;
    const top = result.slice(0, 4).map((slot, i) => `${i + 1}. ${teamName(rows[slot].abbr)}`).join('\n');
    const text = `🎱 My 2027 NBA draft lottery (new 3-2-1 odds):\n${top}\n${SITE_URL}/draft-lottery-simulator`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      window.prompt('Copy your result', text);
    }
  };

  const shownFrom = result ? result.length - revealed : 16;

  return (
    <div className="landing-page guide-page">
      <div className="bg-mesh" aria-hidden="true" />
      <div className="bg-grain" aria-hidden="true" />
      <LandingHeader logoLinksHome={false} />

      <main className="guide-main tc-main">
        <p className="eyebrow">Free tool · New 3-2-1 format</p>
        <h1 className="title-lg">{page.h1}</h1>
        <p className="body guide-lead">{page.description}</p>

        <section className="tc-result panel is-ok" aria-live="polite">
          <p className="eyebrow">Lottery night</p>
          <div className="tc-actions">
            <button type="button" className="btn btn-primary" onClick={run}>{result ? 'Run it again' : 'Run the lottery'}</button>
            {result && revealed >= result.length && (
              <button type="button" className="btn btn-ghost" onClick={share}>{copied ? 'Copied' : 'Share result'}</button>
            )}
          </div>
          {result ? (
            <ol className="lot-results">
              {result.map((slot, pickIndex) => {
                const visible = pickIndex >= shownFrom;
                const jump = slot - pickIndex;
                return (
                  <li key={pickIndex} className={`${visible ? 'is-shown' : ''} ${pickIndex < 4 ? 'is-top' : ''}`}>
                    <span className="lot-pick">{pickIndex + 1}</span>
                    {visible ? (
                      <>
                        <strong>{teamName(rows[slot].abbr)}</strong>
                        <span className={`lot-move ${jump > 0 ? 'is-up' : jump < 0 ? 'is-down' : ''}`}>
                          {jump > 0 ? `▲${jump}` : jump < 0 ? `▼${-jump}` : '–'}
                        </span>
                      </>
                    ) : (
                      <span className="lot-hidden">…</span>
                    )}
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="tc-verdict-reason">Set the standings below, then run the lottery. Picks are revealed from 16 up to No. 1.</p>
          )}
        </section>

        <section className="tc-side panel" aria-label="Lottery standings">
          <p className="eyebrow">Lottery standings (worst record first)</p>
          <p className="tc-hint">
            Default order: the 16 worst records on {dateLabel} from ESPN's public feed. Move teams to match
            your projection; the tier follows the position.
          </p>
          <ol className="lot-rows">
            {rows.map((r, i) => {
              const tier = tierForSlot(i);
              const o = odds[i];
              return (
                <li key={i} className={`lot-row lot-${tier}`}>
                  <span className="lot-slot">{i + 1}</span>
                  <div className="lot-team">
                    <select aria-label={`Lottery slot ${i + 1} team`} className="tc-select" value={r.abbr} onChange={(e) => setRow(i, { abbr: e.target.value })}>
                      {NBA_TEAMS.map((t) => <option key={t.a} value={t.a}>{t.t}</option>)}
                    </select>
                    <span className="lot-meta">
                      {TIER_INFO[tier].label} · {TIER_INFO[tier].balls} {TIER_INFO[tier].balls === 1 ? 'ball' : 'balls'} · #1 {pctLabel(o.first)} · avg pick {o.avgPick.toFixed(1)}
                    </span>
                    <label className="tc-check lot-check">
                      <input type="checkbox" checked={r.wonLastYear} onChange={(e) => setRow(i, { wonLastYear: e.target.checked })} />
                      <span>Won No. 1 last year (can't win it again)</span>
                    </label>
                  </div>
                  <div className="lot-move-btns">
                    <button type="button" className="btn btn-ghost" aria-label={`Move ${teamName(r.abbr)} up`} disabled={i === 0} onClick={() => move(i, -1)}>▲</button>
                    <button type="button" className="btn btn-ghost" aria-label={`Move ${teamName(r.abbr)} down`} disabled={i === rows.length - 1} onClick={() => move(i, 1)}>▼</button>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="tc-side panel" aria-label="Odds table">
          <p className="eyebrow">Every team's odds</p>
          <div className="lt-table-wrap">
            <table className="lt-table">
              <caption>From 20,000 simulated lotteries with your standings</caption>
              <thead>
                <tr><th>Team</th><th>No. 1</th><th>Top 4</th><th>Avg pick</th></tr>
              </thead>
              <tbody>
                {odds.map((o, i) => (
                  <tr key={i}>
                    <td>{i + 1}. {teamName(rows[i].abbr)}</td>
                    <td>{pctLabel(o.first)}</td>
                    <td>{pctLabel(o.top4)}</td>
                    <td>{o.avgPick.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="guide-section">
          <h2 className="title-md landing-seo-title">How the 2027 NBA draft lottery works</h2>
          <ul className="body tc-rules">
            <li><strong>16 teams, 37 balls:</strong> all 16 lottery picks are drawn, not just the top four.</li>
            <li><strong>Three worst records:</strong> 2 balls each (5.4% at No. 1), and they can't fall below 12th.</li>
            <li><strong>Other non-play-in teams:</strong> 3 balls each (8.1%), the best odds in the lottery.</li>
            <li><strong>9th and 10th play-in seeds:</strong> 2 balls each (5.4%).</li>
            <li><strong>Losers of the 7-vs-8 play-in games:</strong> 1 ball each (2.7%).</li>
            <li><strong>No repeats:</strong> no No. 1 pick two years running, and no top-5 pick three years running.</li>
          </ul>
          <p className="body">The format runs for the 2027, 2028 and 2029 drafts.</p>
        </section>

        <section className="guide-faq" aria-labelledby="lot-faq-title">
          <h2 id="lot-faq-title" className="title-md landing-seo-title">Draft lottery FAQ</h2>
          <div className="landing-faq-list">
            {LOTTERY_FAQ.map((item) => (
              <details key={item.question} className="landing-faq-item">
                <summary>{item.question}</summary>
                <p className="body landing-faq-answer">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <NbaToolsNav current="/draft-lottery-simulator" />

        <p className="body tc-sources">
          Rules: <a href="https://sports.yahoo.com/nba/article/the-nbas-3-2-1-lottery-system-is-here-how-will-it-impact-future-drafts-175414282.html" rel="noopener" target="_blank">Yahoo Sports on the 3-2-1 lottery</a> and{' '}
          <a href="https://www.dunkest.com/en/nba/news/240280/nba-overhauls-the-draft-new-anti-tanking-lottery-system-coming-in-2027" rel="noopener" target="_blank">Dunkest</a>.
          Simulated odds match the published tier odds. Unofficial tool, not affiliated with the NBA.
        </p>

        <div className="guide-cta panel panel-accent">
          <p className="eyebrow">Run your own draft night</p>
          <p className="body" style={{ marginTop: 8 }}>
            In Basketball Dynasty, a free basketball GM game, you live with the lottery: imperfect
            scouting, draft-night trades and an owner who wants results.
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
