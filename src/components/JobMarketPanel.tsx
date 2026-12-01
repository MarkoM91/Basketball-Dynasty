import { strategyLabel } from '../data/league';
import { reputation, reputationLabel } from '../engine/jobMarket';
import { useGameStore } from '../store/gameStore';
import type { Franchise } from '../types/game';
import { Panel } from './UI';

/** Career summary line: seasons, record, titles. */
export function careerLine(franchise: Franchise): string {
  const seasons = franchise.career?.seasons ?? [];
  if (!seasons.length) return 'First season as a GM.';
  const wins = seasons.reduce((s, x) => s + x.wins, 0);
  const losses = seasons.reduce((s, x) => s + x.losses, 0);
  const titles = seasons.filter((s) => s.result === 'Champions').length;
  const teams = new Set(seasons.map((s) => s.team)).size;
  return `${seasons.length} season${seasons.length === 1 ? '' : 's'}, ${wins}-${losses}${titles ? `, ${titles} title${titles === 1 ? '' : 's'}` : ''}${teams > 1 ? `, ${teams} teams` : ''}`;
}

/** Fired, or courted by other teams: the offers and what each job means. */
export function JobMarketPanel() {
  const { franchise, acceptJobOffer, stayInJob } = useGameStore();
  const market = franchise?.jobMarket;
  if (!franchise || !market || market.resolved || franchise.phase !== 'season_review' || market.season !== franchise.season) return null;
  const rep = reputation(franchise.career ?? { seasons: [], firings: 0 });
  const fired = market.status === 'fired';

  return (
    <Panel danger={fired} accent={!fired}>
      <p className="eyebrow">{fired ? 'You have been fired' : 'Other teams want you'}</p>
      <p className="body">
        {fired
          ? `Ownership has let you go. It isn't over: ${market.offers.length === 1 ? 'one team is' : `${market.offers.length} teams are`} calling.`
          : 'Your success has been noticed. You can take a new job or stay where you are.'}
      </p>
      <p className="body job-rep">
        Reputation: <strong>{reputationLabel(rep)}</strong> ({rep}) · {careerLine(franchise)}
      </p>
      <ul className="job-offers">
        {market.offers.map((o) => (
          <li key={o.teamId} className="job-offer">
            <div className="job-offer-head">
              <strong>{o.teamName}</strong>
              <span className="chip">{strategyLabel(o.strategy)}</span>
            </div>
            <p className="job-offer-meta">Last season {o.record} · Best player {o.bestPlayer}</p>
            <p className="body job-offer-pitch">{o.pitch}</p>
            <button type="button" className="btn btn-primary" onClick={() => acceptJobOffer(o.teamId)}>
              Take the job
            </button>
          </li>
        ))}
      </ul>
      {!fired && (
        <button type="button" className="btn btn-ghost" style={{ width: '100%' }} onClick={stayInJob}>
          Stay with the {franchise.city} {franchise.name}
        </button>
      )}
    </Panel>
  );
}

/** Recent league moves (AI trades, signings, departures, retirements, GM hires). */
export function LeagueMovesPanel({ limit = 12, title = 'Around the league' }: { limit?: number; title?: string }) {
  const { league } = useGameStore();
  const moves = (league?.moves ?? []).slice(0, limit);
  if (!moves.length) return null;
  const icon = { trade: '🔁', signing: '✍️', departure: '🚪', retirement: '👋', gm: '💼' } as const;
  return (
    <Panel>
      <p className="eyebrow">{title}</p>
      <ul className="league-moves">
        {moves.map((m, i) => (
          <li key={`${m.season}-${i}`}>
            <span aria-hidden="true">{icon[m.kind]}</span>
            <span>{m.text}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
