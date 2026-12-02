import { SITE_URL } from '../seo';

export const NBA_TOOLS = [
  { href: '/82-0-challenge', title: '82-0 Challenge', description: 'Spin six NBA teams, pick one player from each, chase a perfect season.' },
  { href: '/mock-draft-simulator', title: '2027 mock draft simulator', description: 'Run the lottery, then draft for your team against AI front offices.' },
] as const;

const faqLd = (faq: { question: string; answer: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faq.map((item) => ({
    '@type': 'Question',
    name: item.question,
    acceptedAnswer: { '@type': 'Answer', text: item.answer },
  })),
});

const appLd = (name: string, path: string, description: string) => ({
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name,
  url: `${SITE_URL}${path}`,
  applicationCategory: 'SportsApplication',
  operatingSystem: 'Any (browser)',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  description,
});

export const PERFECT_SEASON_FAQ = [
  {
    question: 'How does the 82-0 Challenge work?',
    answer: 'You spin six random NBA teams, one at a time, and take one real player from each: two guards, two forwards, a center and a sixth man. Then your team plays an 82-game season against the real 2026-27 rosters.',
  },
  {
    question: 'What is All-time mode?',
    answer: 'Each spin is a franchise in a random decade, from the 1960s to today: the 1990s Chicago Bulls, the 1980s Los Angeles Lakers, the 1990s Seattle SuperSonics. Every player is rated on his best season with that team in that decade, and your all-time six still play the real 2026-27 league.',
  },
  {
    question: 'Has anyone gone 82-0?',
    answer: 'In the real NBA, no: the best record ever is 73-9. In the challenge it happens, but rarely. Even a great draft usually loses a few games, because every game carries some luck.',
  },
  {
    question: 'Is it the same for everyone?',
    answer: 'The daily challenge is: everyone gets the same six teams in the same order, and the same team plays the same season. Unlimited mode spins new teams every game.',
  },
  {
    question: 'Where do the players and ratings come from?',
    answer: "Today mode uses real 2026-27 NBA rosters from ESPN's public feed. All-time mode uses historical season statistics. Ratings are Basketball Dynasty's own: today's from recent NBA statistics, all-time ones from each player's player efficiency rating and win shares in his best season with that team.",
  },
];

/**
 * 2027 lottery odds under the 3-2-1 format, from 2,000,000 simulated lotteries with
 * src/engine/nbaLottery.ts (no team ineligible for No. 1). Percentages; picks 1–16.
 */
export const LOTTERY_ODDS_2027 = [
  { slots: '1–3', who: 'Three worst records', balls: 2, first: 5.4, top4: 22.2, top8: 46.2, avg: 8.1, lowest: 12 },
  { slots: '4–10', who: 'Other non-play-in teams', balls: 3, first: 8.1, top4: 31.7, top8: 60.7, avg: 7.4, lowest: 16 },
  { slots: '11–14', who: '9th and 10th play-in seeds', balls: 2, first: 5.4, top4: 22.2, top8: 46.1, avg: 9.1, lowest: 16 },
  { slots: '15–16', who: 'Lost the 7-vs-8 play-in game', balls: 1, first: 2.7, top4: 11.6, top8: 26.2, avg: 11.6, lowest: 16 },
] as const;

export const MOCK_DRAFT_FAQ = [
  {
    question: 'How does the 2027 mock draft simulator work?',
    answer: 'Pick a team (or just watch), choose one or two rounds, and run the new 3-2-1 lottery or use the order by record. AI teams then draft from the big board, leaning toward positions their real rosters lack, and you make your own team\'s picks.',
  },
  {
    question: 'How is the 2027 draft order set?',
    answer: 'Under the new rules, all 16 lottery picks are drawn. Picks 17 to 30 go to the other teams, worst record first. In round 2, the lottery order is reversed for picks 31 to 46, then the other teams pick worst record first.',
  },
  {
    question: 'What are the 2027 NBA draft lottery odds?',
    answer: 'Under the new 3-2-1 format, each of the seven non-play-in teams outside the bottom three has an 8.1% chance at No. 1. The three worst teams and the four 9th and 10th play-in seeds have 5.4% each, and the two teams that lose the 7-vs-8 play-in game have 2.7%. The three worst teams can fall no lower than 12th.',
  },
  {
    question: 'Are traded picks included?',
    answer: 'No. Each team uses its own picks. Many 2027 picks have been traded with protections; this simulator doesn\'t model those.',
  },
  {
    question: 'Who are the top 2027 NBA draft prospects?',
    answer: 'Kansas forward Tyran Stokes tops most boards, with Arkansas guard Jordan Smith Jr., Arizona guard Caleb Holt, Georgia wing Kanon Catchings and Slovenian wing Stefan Joksimovic close behind. The board here blends several public boards and is updated during the season.',
  },
];

export function mockDraftJsonLd() {
  return [appLd('2027 NBA Mock Draft Simulator', '/mock-draft-simulator', 'Run the 2027 NBA draft lottery and a full mock draft with real prospects.'), faqLd(MOCK_DRAFT_FAQ)];
}

export function perfectSeasonJsonLd() {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'VideoGame',
      name: '82-0 Challenge',
      url: `${SITE_URL}/82-0-challenge`,
      genre: ['Sports', 'Puzzle'],
      gamePlatform: 'Web browser',
      applicationCategory: 'Game',
      operatingSystem: 'Any (browser)',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description: "Spin six NBA teams, today's or all-time by decade, take one real player from each, and see if your team can go 82-0.",
    },
    faqLd(PERFECT_SEASON_FAQ),
  ];
}
