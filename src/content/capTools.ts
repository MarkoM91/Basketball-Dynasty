import { NBA_CAP, NBA_SEASON, NBA_TAX, fmtExact } from '../engine/nbaTradeRules';
import { TAX_BRACKET } from '../engine/nbaCapRules';
import { SITE_URL } from '../seo';

export const NBA_TOOLS = [
  { href: '/cap-draft', title: 'Cap Draft: daily NBA puzzle', description: 'Build the best lineup under the salary cap. New puzzle every day.' },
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

export const CAP_DRAFT_FAQ = [
  {
    question: 'How do you play Cap Draft?',
    answer: 'Pick two guards, two forwards and a center from the day\'s pool of real NBA players without going over the $110M budget. Your score is the total of their ratings. Everyone gets the same pool, and a new one starts every day at midnight UTC.',
  },
  {
    question: 'What do the squares in my result mean?',
    answer: 'One square per player you picked: green if he is in the best possible lineup for that day, yellow if not.',
  },
  {
    question: 'Where do the salaries and ratings come from?',
    answer: 'Salaries are 2026-27 figures from ESPN\'s public roster feed. Ratings are Basketball Dynasty\'s own, built from each player\'s recent NBA statistics.',
  },
];

export function lotteryJsonLd() {
  return [appLd('NBA Draft Lottery Simulator', '/draft-lottery-simulator', 'Simulate the 2027 NBA draft lottery with the new 3-2-1 odds.'), faqLd(LOTTERY_FAQ)];
}

export function capDraftJsonLd() {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'VideoGame',
      name: 'Cap Draft',
      url: `${SITE_URL}/cap-draft`,
      genre: ['Puzzle', 'Sports'],
      gamePlatform: 'Web browser',
      applicationCategory: 'Game',
      operatingSystem: 'Any (browser)',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description: 'A daily NBA puzzle: build the best lineup of real players under the salary cap.',
    },
    faqLd(CAP_DRAFT_FAQ),
  ];
}
