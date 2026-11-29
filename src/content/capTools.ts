import { NBA_CAP, NBA_SEASON, NBA_TAX, fmtExact } from '../engine/nbaTradeRules';
import { TAX_BRACKET } from '../engine/nbaCapRules';
import { SITE_URL } from '../seo';

export const NBA_TOOLS = [
  { href: '/82-0-challenge', title: '82-0 Challenge', description: 'Spin six NBA teams, pick one player from each, chase a perfect season.' },
  { href: '/mock-draft-simulator', title: '2027 mock draft simulator', description: 'Run the lottery, then draft for your team against AI front offices.' },
  { href: '/draft-lottery-simulator', title: 'Draft lottery simulator', description: "Run the 2027 lottery with the NBA's new 3-2-1 odds." },
  { href: '/luxury-tax-calculator', title: 'Luxury tax calculator', description: "A team's 2026-27 tax bill, bracket by bracket." },
  { href: '/max-contract-calculator', title: 'Max contract calculator', description: 'What a max deal is worth, year by year.' },
] as const;

export const LUXURY_TAX_FAQ = [
  {
    question: `What is the NBA luxury tax line for ${NBA_SEASON}?`,
    answer: `${fmtExact(NBA_TAX)}. Teams whose salary is above it at the end of their season pay tax on every dollar over the line.`,
  },
  {
    question: 'How is the luxury tax calculated?',
    answer: `The amount over the line is split into brackets of ${fmtExact(TAX_BRACKET)}. Standard taxpayers pay $1.00 per dollar in the first bracket, $1.25 in the second, $3.50 in the third and $4.75 in the fourth, then $0.50 more for each bracket after that.`,
  },
  {
    question: 'What is a repeater taxpayer?',
    answer: 'A team that paid the tax in at least three of the previous four seasons. Repeaters pay $3.00, $3.25, $5.50 and $6.75 per dollar in the first four brackets, then $0.50 more per bracket.',
  },
  {
    question: 'When is the luxury tax bill set?',
    answer: "On the team's salary at the end of its season. Trades and waivers before then can lower the bill, which is why teams make tax-saving moves at the trade deadline.",
  },
  {
    question: 'Where does the tax money go?',
    answer: 'Part of it is paid out to teams that stay under the tax, so going over the line costs a team twice: it pays the tax and misses out on that share.',
  },
];

export const MAX_CONTRACT_FAQ = [
  {
    question: `How much is an NBA max contract in ${NBA_SEASON}?`,
    answer: `The starting salary is a share of the ${fmtExact(NBA_CAP)} cap: 25% for players with 0–6 years of service, 30% for 7–9 years and 35% for 10 or more.`,
  },
  {
    question: 'How do raises work on a max contract?',
    answer: 'Each year adds a percentage of the first-year salary: 8% a year when re-signing with your own team (up to five years), and 5% a year when signing with a new team (up to four years).',
  },
  {
    question: 'Can a max contract start above the tier?',
    answer: "Yes. A player can always receive 105% of his previous salary, even if that is more than his tier's maximum.",
  },
  {
    question: 'What is the supermax?',
    answer: 'The designated veteran extension lets a player with 7–9 years of service earn 35% of the cap if he meets award criteria, such as All-NBA, MVP or Defensive Player of the Year, and is still with the team that drafted him (or traded for him on his rookie deal). Pick the 10+ tier to see that amount.',
  },
  {
    question: 'Are these numbers official?',
    answer: `The cap is the NBA's official ${NBA_SEASON} figure. Contracts signed in later seasons use that season's cap, so treat future starting salaries as estimates.`,
  },
];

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

export function luxuryTaxJsonLd() {
  return [appLd('NBA Luxury Tax Calculator', '/luxury-tax-calculator', `Calculate an NBA team's ${NBA_SEASON} luxury tax bill, including repeater rates.`), faqLd(LUXURY_TAX_FAQ)];
}

export function maxContractJsonLd() {
  return [appLd('NBA Max Contract Calculator', '/max-contract-calculator', `Calculate an NBA maximum contract for ${NBA_SEASON}, year by year.`), faqLd(MAX_CONTRACT_FAQ)];
}

export const LOTTERY_FAQ = [
  {
    question: 'How does the new NBA draft lottery work in 2027?',
    answer: 'The NBA approved a new "3-2-1" lottery in May 2026 for the 2027, 2028 and 2029 drafts. Sixteen teams are in it, and all 16 picks are drawn. The three worst teams get 2 balls each, the other seven non-play-in teams 3 each, the four 9th and 10th play-in seeds 2 each, and the two teams that lose the 7-vs-8 play-in game 1 each: 37 balls in all.',
  },
  {
    question: 'What are the odds of the No. 1 pick in 2027?',
    answer: '8.1% for the seven non-play-in teams outside the bottom three, 5.4% for the three worst teams and for the 9th and 10th play-in seeds, and 2.7% for the two 7-vs-8 play-in losers.',
  },
  {
    question: 'How far can the worst teams fall?',
    answer: 'The three worst records can fall no lower than 12th. Every other lottery team can fall as far as 16th.',
  },
  {
    question: 'Can a team win the No. 1 pick two years in a row?',
    answer: 'No. A team can\'t get the No. 1 pick in back-to-back drafts, or a top-5 pick three years in a row. Washington won the 2026 lottery, so it can\'t pick first in 2027. Tick "Won No. 1 last year" for any team this applies to.',
  },
  {
    question: 'Why did the NBA change the lottery?',
    answer: 'To stop tanking. Under the old system the three worst teams each had a 14% chance at No. 1; now finishing last gives worse odds than finishing just outside the bottom three.',
  },
];

export const PERFECT_SEASON_FAQ = [
  {
    question: 'How does the 82-0 Challenge work?',
    answer: 'You spin six random NBA teams, one at a time, and take one real player from each: two guards, two forwards, a center and a sixth man. Then your team plays an 82-game season against the real 2026-27 rosters.',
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
    answer: "Rosters are real 2026-27 NBA rosters from ESPN's public feed. Ratings are Basketball Dynasty's own, built from each player's recent NBA statistics.",
  },
];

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

export function lotteryJsonLd() {
  return [appLd('NBA Draft Lottery Simulator', '/draft-lottery-simulator', 'Simulate the 2027 NBA draft lottery with the new 3-2-1 odds.'), faqLd(LOTTERY_FAQ)];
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
      description: 'Spin six NBA teams, take one real player from each, and see if your team can go 82-0.',
    },
    faqLd(PERFECT_SEASON_FAQ),
  ];
}
