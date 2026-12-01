/**
 * Living league + GM job market: sim several full seasons through the store and check that the
 * league changes (aging, retirements, AI trades, departures), rosters stay sane (no player on two
 * teams, no bloat), and a fired GM can take a new job and keep playing.
 */
import { build } from 'esbuild';

const SEASONS = Number(process.argv[2] ?? 4);
const result = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import { strict as assert } from 'node:assert';
import { useGameStore as store } from './src/store/gameStore';
import { seasonEndCareer } from './src/engine/jobMarket';

const SEASONS = ${SEASONS};
const s = () => store.getState();
s().selectScenario('stuck_middle');
s().startGame();

function rosterCheck(label) {
  const { league, franchise } = s();
  const seen = new Map();
  const sizes = [];
  for (const team of league.teams) {
    const roster = team.isUser ? franchise.roster : league.rosters[team.city + '|' + team.name] ?? [];
    sizes.push(roster.length);
    for (const p of roster) {
      const key = p.id;
      if (seen.has(key) && seen.get(key).team !== team.fullName) throw new Error(label + ': ' + key + ' on ' + seen.get(key).team + ' and ' + team.fullName + ' :: ' + JSON.stringify([seen.get(key).p, p].map((x) => ({ id: x.id, ovr: x.overall, c: x.contract, note: x.gmNote }))));
      seen.set(key, { team: team.fullName, p });
    }
  }
  assert.ok(Math.max(...sizes) <= 18, label + ': roster over 18 (' + Math.max(...sizes) + ')');
  assert.ok(Math.min(...sizes) >= 10, label + ': roster under 10 (' + Math.min(...sizes) + ')');
  return { min: Math.min(...sizes), max: Math.max(...sizes) };
}

function topTeams() {
  return [...s().league.teams].sort((a, b) => b.strength - a.strength).slice(0, 4).map((t) => t.abbrev + ' ' + Math.round(t.strength));
}

const startStars = new Map();
for (const team of s().league.teams) {
  if (team.isUser) continue;
  const best = [...(s().league.rosters[team.city + '|' + team.name] ?? [])].sort((a, b) => b.overall - a.overall)[0];
  if (best) startStars.set(best.firstName + ' ' + best.lastName, team.fullName);
}

let hired = false;
for (let season = 0; season < SEASONS; season++) {
  let guard = 0;
  const start = s().franchise.season;
  while (s().franchise.season === start && guard++ < 400) {
    const f = s().franchise;
    if (f.phase === 'regular_season' || f.phase === 'trade_deadline') s().advanceToPlayoffs();
    else if (f.phase === 'playoffs') s().simPlayoffSeries();
    else if (f.phase === 'season_review') {
      // Season 2: force a firing to exercise the job market.
      if (season === 1 && !f.jobMarket) {
        const forced = seasonEndCareer({ ...f, jobSecurity: 5, career: { seasons: [{ season: f.season - 1, team: f.city + ' ' + f.name, wins: 30, losses: 52, result: 'Missed playoffs' }], firings: 0 } }, s().league);
        store.setState({ franchise: forced });
      }
      const m = s().franchise.jobMarket;
      if (m && m.status === 'fired' && !m.resolved) {
        assert.ok(m.offers.length >= 1, 'fired GM gets at least one offer');
        const before = s().franchise.city + ' ' + s().franchise.name;
        s().acceptJobOffer(m.offers[0].teamId);
        const after = s().franchise;
        assert.notEqual(after.city + ' ' + after.name, before, 'GM moved team');
        assert.equal(s().league.teams.filter((t) => t.isUser).length, 1, 'exactly one user team');
        assert.equal(s().league.teams.find((t) => t.isUser).id, after.leagueTeamId, 'user team linked');
        console.log('  fired from ' + before + ' -> hired by ' + after.city + ' ' + after.name + ' (' + m.offers.length + ' offers)');
        hired = true;
      }
      s().advanceWeek();
    } else if (f.phase === 'draft_scouting' || f.phase === 'draft_night') s().finishDraft();
    else if (f.phase === 'contract_renewals') {
      for (const p of s().franchise.roster.filter((x) => x.contract.yearsRemaining === 0 || x.contract.isExpiring)) {
        if (p.isStar || p.role === 'Star' || p.role === 'Franchise Player' || p.overall >= 78) s().renewPlayerContract(p.id);
        else s().releasePlayerContract(p.id);
      }
      for (const p of s().franchise.roster.filter((x) => x.contract.yearsRemaining === 0 || x.contract.isExpiring)) s().releasePlayerContract(p.id);
      if ((s().franchise.coach.contractYearsRemaining ?? 0) === 0) s().renewCoachContract();
      s().openFreeAgency();
    }
    else if (f.phase === 'free_agency') s().advanceFreeAgency(true);
    else s().advanceWeek();
  }
  assert.ok(guard < 400, 'season loop finished (stuck in ' + s().franchise.phase + ')');
  const sizes = rosterCheck('season ' + (season + 1));
  const moves = (s().league.moves ?? []).filter((m) => m.season === s().franchise.season - 1 || m.season === s().franchise.season);
  const kinds = moves.reduce((acc, m) => ({ ...acc, [m.kind]: (acc[m.kind] ?? 0) + 1 }), {});
  const f = s().franchise;
  console.log('season ' + (season + 1) + ': GM of ' + f.city + ' ' + f.name + ', job ' + f.jobSecurity + '%, rosters ' + sizes.min + '-' + sizes.max + ', moves ' + JSON.stringify(kinds) + ', top ' + topTeams().join(', '));
}

let moved = 0;
for (const [name, from] of startStars) {
  const now = s().league.teams.find((t) => (t.isUser ? s().franchise.roster : s().league.rosters[t.city + '|' + t.name] ?? []).some((p) => p.firstName + ' ' + p.lastName === name));
  if (!now || now.fullName !== from) moved++;
}
console.log('franchise stars no longer with their original team after ' + SEASONS + ' seasons: ' + moved + '/' + startStars.size);
console.log('sample moves:'); (s().league.moves ?? []).slice(0, 8).forEach((m) => console.log('  [' + m.kind + '] ' + m.text));
assert.ok(hired, 'job market exercised');
assert.ok(moved >= 5, 'the league changed');
console.log('PASS living league + job market');
`,
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
  banner: { js: "Object.defineProperty(globalThis,'localStorage',{value:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}},configurable:true});" },
});
try {
  await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'));
} catch (error) {
  console.error(String(error.stack ?? error.message).slice(0, 1200));
  process.exitCode = 1;
}
