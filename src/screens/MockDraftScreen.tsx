import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LandingFooter, LandingHeader } from '../components/LandingChrome';
import { NbaToolsNav } from '../components/NbaToolsNav';
import { LOTTERY_ODDS_2027, MOCK_DRAFT_FAQ } from '../content/capTools';
import { NBA_ROSTERS, NBA_TEAMS } from '../data/nbaToolData';
import { PROSPECTS_2027, PROSPECTS_UPDATED } from '../data/draftProspects2027';
import { runLottery } from '../engine/nbaLottery';
import { aiPick, buildDraftOrder, standingsOrder, teamNeeds, type DraftSlot } from '../engine/mockDraft';
import { PUBLIC_PAGES, SITE_URL } from '../seo';

const teamName = (a: string) => NBA_TEAMS.find((t) => t.a === a)?.t ?? a;
const NEEDS = teamNeeds(NBA_ROSTERS);
const STANDINGS = standingsOrder(NBA_TEAMS);
const NO_ONE_PICKS_FIRST_AGAIN = new Set(['WSH', 'WAS']);

interface Made {
  slot: DraftSlot;
  prospect: number;
}

export function MockDraftScreen() {
  const page = PUBLIC_PAGES['/mock-draft-simulator'];
  const [myTeam, setMyTeam] = useState('');
  const [rounds, setRounds] = useState<1 | 2>(1);
  const [useLottery, setUseLottery] = useState(true);
  const [order, setOrder] = useState<DraftSlot[] | null>(null);
  const [made, setMade] = useState<Made[]>([]);
  const [copied, setCopied] = useState(false);

  const slots = useMemo(() => (order ? order.filter((s) => s.round <= rounds) : []), [order, rounds]);
  const taken = new Set(made.map((m) => m.prospect));
  const available = PROSPECTS_2027.map((p, boardIndex) => ({ ...p, boardIndex })).filter((p) => !taken.has(p.boardIndex));
  const current = slots[made.length];
  const done = order !== null && made.length >= slots.length;
  const myTurn = Boolean(current && myTeam && current.team === myTeam);

  const start = () => {
    const entries = Array.from({ length: 16 }, (_, slot) => ({ slot, wonLastYear: NO_ONE_PICKS_FIRST_AGAIN.has(STANDINGS[slot]) }));
    const lotteryOrder = useLottery ? runLottery(entries) : entries.map((e) => e.slot);
    setOrder(buildDraftOrder(STANDINGS, lotteryOrder));
    setMade([]);
    setCopied(false);
  };

  /** AI picks until it's the user's turn (or `count` picks, or the end). */
  const simulate = (count: number) => {
    setMade((prev) => {
      const next = [...prev];
      const takenNow = new Set(next.map((m) => m.prospect));
      for (let i = 0; i < count; i++) {
        const slot = slots[next.length];
        if (!slot || (myTeam && slot.team === myTeam)) break;
        const pool = PROSPECTS_2027.map((p, boardIndex) => ({ ...p, boardIndex })).filter((p) => !takenNow.has(p.boardIndex));
        if (!pool.length) break;
        const choice = pool[aiPick(pool, NEEDS[slot.team], Math.random)];
        takenNow.add(choice.boardIndex);
        next.push({ slot, prospect: choice.boardIndex });
      }
      return next;
    });
  };

  const draft = (boardIndex: number) => {
    if (!current || !myTurn) return;
    setMade((prev) => (prev.length === made.length ? [...prev, { slot: current, prospect: boardIndex }] : prev));
  };

  const share = async () => {
    const top = made.slice(0, 5).map((m) => `${m.slot.pick}. ${teamName(m.slot.team)}: ${PROSPECTS_2027[m.prospect].n}`);
    const mine = myTeam ? made.filter((m) => m.slot.team === myTeam && m.slot.pick > 5).map((m) => `${m.slot.pick}. ${teamName(m.slot.team)}: ${PROSPECTS_2027[m.prospect].n}`) : [];
    const text = `🏀 My 2027 NBA mock draft\n${[...top, ...(mine.length ? ['…', ...mine] : [])].join('\n')}\n${SITE_URL}/mock-draft-simulator`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      window.prompt('Copy your mock draft', text);
    }
  };

  return (
    <div className="landing-page guide-page">
      <div className="bg-mesh" aria-hidden="true" />
      <div className="bg-grain" aria-hidden="true" />
      <LandingHeader logoLinksHome={false} />

      <main className="guide-main tc-main">
        <p className="eyebrow">Free tool · 2027 draft · New lottery rules</p>
        <h1 className="title-lg">{page.h1}</h1>
        <p className="body guide-lead">{page.description}</p>

        {!order && (
          <section className="tc-side panel" aria-label="Set up your mock draft">
            <label className="tc-field">
              <span>Your team (you make its picks)</span>
              <select className="tc-select" value={myTeam} onChange={(e) => setMyTeam(e.target.value)}>
                <option value="">Just watch: every team is AI</option>
                {[...NBA_TEAMS].sort((a, b) => a.t.localeCompare(b.t)).map((t) => <option key={t.a} value={t.a}>{t.t}</option>)}
              </select>
            </label>
            <div className="tc-field">
              <span>Rounds</span>
              <div className="seg tc-seg" role="radiogroup" aria-label="Rounds">
                <button type="button" role="radio" aria-checked={rounds === 1} className={rounds === 1 ? 'is-on' : ''} onClick={() => setRounds(1)}>First round<small>30 picks</small></button>
                <button type="button" role="radio" aria-checked={rounds === 2} className={rounds === 2 ? 'is-on' : ''} onClick={() => setRounds(2)}>Both rounds<small>60 picks</small></button>
              </div>
            </div>
            <div className="tc-field">
              <span>Draft order</span>
              <div className="seg tc-seg" role="radiogroup" aria-label="Draft order">
                <button type="button" role="radio" aria-checked={useLottery} className={useLottery ? 'is-on' : ''} onClick={() => setUseLottery(true)}>Run the lottery<small>3-2-1 odds</small></button>
                <button type="button" role="radio" aria-checked={!useLottery} className={!useLottery ? 'is-on' : ''} onClick={() => setUseLottery(false)}>No lottery<small>By record</small></button>
              </div>
            </div>
            <button type="button" className="btn btn-primary ps-spin-btn" onClick={start}>Start the draft</button>
            <p className="tc-hint">
              Standings: records on 6 November 2026 from ESPN's public feed. Each team uses its own picks; traded picks
              aren't included.
            </p>
          </section>
        )}

        {order && !done && current && (
          <section className={`tc-result panel ${myTurn ? 'is-pending' : 'is-ok'}`} aria-live="polite">
            <p className="eyebrow">Round {current.round} · Pick {current.pick}</p>
            <h2 className="title-md">{teamName(current.team)} {myTurn ? 'are on the clock: your pick' : 'are on the clock'}</h2>
            {!myTurn && (
              <div className="tc-actions">
                <button type="button" className="btn btn-primary" onClick={() => simulate(1)}>Next pick</button>
                <button type="button" className="btn btn-secondary" onClick={() => simulate(60)}>
                  {myTeam && slots.slice(made.length).some((s) => s.team === myTeam) ? 'Sim to my pick' : 'Sim to the end'}
                </button>
              </div>
            )}
            {myTurn && <p className="tc-verdict-reason">Tap a prospect on the board to draft him.</p>}
          </section>
        )}

        {order && !done && (
          <section className="tc-side panel" aria-label="Big board">
            <p className="eyebrow">Big board · {available.length} available</p>
            <ul className="cd-pool">
              {available.slice(0, myTurn ? 30 : 12).map((p) => (
                <li key={p.n}>
                  <button type="button" className="cd-card md-prospect" disabled={!myTurn} onClick={() => draft(p.boardIndex)}>
                    <span className="md-rank">{p.boardIndex + 1}</span>
                    <span className="cd-card-name"><strong>{p.n}</strong><small>{p.p} · {p.s}</small></span>
                    <span className="cd-card-salary">{myTurn ? 'Draft' : ''}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {order && (
          <section className="tc-side panel" aria-label="Draft results">
            <p className="eyebrow">{done ? 'Final mock draft' : 'Picks so far'}</p>
            {done && (
              <div className="tc-actions">
                <button type="button" className="btn btn-primary" onClick={share}>{copied ? 'Copied' : 'Share mock draft'}</button>
                <button type="button" className="btn btn-ghost" onClick={() => setOrder(null)}>New mock draft</button>
              </div>
            )}
            <ol className="md-results">
              {slots.map((slot, i) => {
                const m = made[i];
                const lotteryJump = slot.round === 1 && slot.pick <= 16 ? slot.standing + 1 - slot.pick : 0;
                return (
                  <li key={slot.pick} className={`${m ? 'is-made' : ''} ${slot.team === myTeam ? 'is-mine' : ''} ${i === made.length ? 'is-current' : ''}`}>
                    <span className="md-pick">{slot.pick}</span>
                    <span className="md-team">
                      <strong>{teamName(slot.team)}</strong>
                      {lotteryJump > 0 && <small className="lot-move is-up"> ▲{lotteryJump}</small>}
                      {lotteryJump < 0 && <small className="lot-move is-down"> ▼{-lotteryJump}</small>}
                    </span>
                    <span className="md-player">{m ? `${PROSPECTS_2027[m.prospect].n} · ${PROSPECTS_2027[m.prospect].p}` : '—'}</span>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        <section className="tc-side panel md-odds" aria-labelledby="md-odds-title">
          <h2 id="md-odds-title" className="title-md">2027 NBA draft lottery odds</h2>
          <p className="body">
            The new 3-2-1 lottery draws all 16 picks. The worst teams no longer have the best odds: finishing
            just outside the bottom three gives the best chance at No. 1.
          </p>
          <div className="md-odds-wrap">
            <table className="md-odds-table">
              <thead>
                <tr>
                  <th scope="col">Lottery spot</th>
                  <th scope="col">Balls</th>
                  <th scope="col">No. 1</th>
                  <th scope="col">Top 4</th>
                  <th scope="col" className="md-odds-wide">Top 8</th>
                  <th scope="col" className="md-odds-wide">Avg. pick</th>
                  <th scope="col">Lowest</th>
                </tr>
              </thead>
              <tbody>
                {LOTTERY_ODDS_2027.map((row) => (
                  <tr key={row.slots}>
                    <th scope="row">{row.slots}<small>{row.who}</small></th>
                    <td>{row.balls}</td>
                    <td><strong>{row.first}%</strong></td>
                    <td>{row.top4}%</td>
                    <td className="md-odds-wide">{row.top8}%</td>
                    <td className="md-odds-wide">{row.avg}</td>
                    <td>{row.lowest}th</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="tc-hint">
            Odds per team, from 2,000,000 simulated lotteries with the 37-ball format. Lottery spot 1 is the worst
            record. A team that won No. 1 the year before can't win it again; its odds go to the others.
          </p>
        </section>

        <section className="guide-faq" aria-labelledby="md-faq-title">
          <h2 id="md-faq-title" className="title-md landing-seo-title">Mock draft FAQ</h2>
          <div className="landing-faq-list">
            {MOCK_DRAFT_FAQ.map((item) => (
              <details key={item.question} className="landing-faq-item">
                <summary>{item.question}</summary>
                <p className="body landing-faq-answer">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <NbaToolsNav current="/mock-draft-simulator" />

        <p className="body tc-sources">
          Prospect board updated {new Date(`${PROSPECTS_UPDATED}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}, blending public boards (Ultimate Big Board consensus, NBA Draft Room, CBS Sports).
          Unofficial tool, not affiliated with the NBA.
        </p>

        <div className="guide-cta panel panel-accent">
          <p className="eyebrow">Live draft night</p>
          <p className="body" style={{ marginTop: 8 }}>
            In Basketball Dynasty, a free basketball GM game, you scout prospects with imperfect
            information, trade picks on draft night, and live with how your picks turn out.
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
