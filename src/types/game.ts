export type Position = 'PG' | 'SG' | 'SF' | 'PF' | 'C';

export type PlayerRole =
  | 'Franchise Player'
  | 'Star'
  | 'Starter'
  | 'Sixth Man'
  | 'Rotation'
  | 'Bench'
  | 'Prospect'
  | 'Veteran Mentor'
  | 'Injured';

export type MoraleLevel = 'Happy' | 'Stable' | 'Concerned' | 'Frustrated' | 'Angry';
export type DevTrend = 'Up' | 'Stable' | 'Down' | 'Stalled';
export type WindowStatus =
  | 'Deep Rebuild'
  | 'Early Rebuild'
  | 'Developing Core'
  | 'Play-In Team'
  | 'Rising Contender'
  | 'Title Contender'
  | 'Aging Contender'
  | 'Expensive Mediocrity'
  | 'Post-Dynasty Decline';

export type SeasonPhase =
  | 'offseason'
  | 'draft_scouting'
  | 'draft_night'
  | 'contract_renewals'
  | 'free_agency'
  | 'training_camp'
  | 'regular_season'
  | 'trade_deadline'
  | 'playoffs'
  | 'season_review';

export type DevFocus =
  | 'Primary Ball Handler'
  | 'Catch-and-Shoot Wing'
  | 'Defensive Stopper'
  | 'Rim Protector'
  | 'Stretch Big'
  | 'Sixth Man Scorer'
  | 'Playmaking Big'
  | 'Off-Ball Movement'
  | 'Strength & Conditioning'
  | 'Injury Recovery';

export interface Contract {
  yearsRemaining: number;
  annualSalary: number;
  isMax: boolean;
  isExpiring: boolean;
  birdYears?: number;
  isRestricted?: boolean;
  signedVia?: 'standard' | 'mle' | 'room' | 'minimum' | 'rookie';
  hasPlayerOption?: boolean;
  hasTeamOption?: boolean;
}

export type PlayerTrait =
  | 'leader'
  | 'gym_rat'
  | 'clutch'
  | 'iron_man'
  | 'loyal'
  | 'ring_chaser'
  | 'diva'
  | 'mercenary';

export interface Player {
  id: string;
  firstName: string;
  lastName: string;
  age: number;
  position: Position;
  overall: number;
  potential: number;
  contract: Contract;
  morale: MoraleLevel;
  role: PlayerRole;
  tradeValue: 'Low' | 'Medium' | 'High' | 'Premium';
  devTrend: DevTrend;
  injuryRisk: 'Low' | 'Medium' | 'High';
  systemFit: 'Poor' | 'Fair' | 'Good' | 'Excellent';
  gmNote: string;
  workEthic: 'Low' | 'Average' | 'High' | 'Elite';
  minutesPerGame: number;
  devFocus?: DevFocus;
  injured?: boolean;
  injuryWeeks?: number;
  /** 0–100 game fatigue. Above 50 it lowers effective rating and raises injury risk. */
  fatigue?: number;
  /** Personality. Usually derived from the id (see engine/personality); stored when carried over. */
  traits?: PlayerTrait[];
  isStar?: boolean;
  /** True OVR used in simulation. When undefined, overall IS the true value. */
  hiddenOverall?: number;
  /** OVR at start of last offseason — used to show season delta on roster screen. */
  prevOverall?: number;
  /** Real listed height when known (roster data); otherwise derived from ratings. */
  heightInches?: number;
  /** Season this player was drafted (rookie year). */
  draftSeason?: number;
  draftPick?: number;
  seasonStats?: PlayerSeasonStats;
  priorSeasonStats?: PlayerSeasonStats;
}

export interface PlayerSeasonStats {
  games: number;
  ppg: number;
  rpg: number;
  apg: number;
  mpg: number;
}

export type DraftClassStrength = 'Weak' | 'Average' | 'Loaded' | 'Deep';

export interface Prospect {
  id: string;
  firstName: string;
  lastName: string;
  age: number;
  position: Position;
  scoutedOverall: [number, number];
  potential: [number, number];
  floor: number;
  ceiling: number;
  bustRisk: 'Low' | 'Medium' | 'High';
  workEthic: 'Low' | 'Average' | 'High' | 'Elite';
  personality: string;
  medicalFlag?: string;
  interviewGrade: string;
  workoutGrade: string;
  archetype: string;
  scoutNote: string;
  hiddenTraits?: string[];
  trueOverall?: number;
  truePotential?: number;
  /** Player is playing overseas — can be stashed instead of drafted to roster. */
  isInternational?: boolean;
  /** Years until stashed player becomes callable (1 or 2). */
  stashYears?: 1 | 2;
}

export interface StashedPlayer {
  prospect: Prospect;
  draftSeason: number;
  yearsRemaining: number;
}

export interface DraftPick {
  year: number;
  round: 1 | 2;
  originalTeam: string;
  protections?: string;
  /** Exact overall slot when the draft order is set (current draft) — drives value and ownership. */
  slot?: number;
}

export type GhostType = 'passed_pick' | 'traded_pick' | 'traded_player' | 'lost_star' | 'bad_contract';

export interface FranchiseGhost {
  id: string;
  season: number;
  week: number;
  type: GhostType;
  title: string;
  story: string;
  severity: 'minor' | 'major' | 'haunting';
  subjectName: string;
  watchNote?: string;
}

export interface DraftNightLogEntry {
  pick: number;
  round: 1 | 2;
  teamName: string;
  prospectName: string;
  isUser: boolean;
  note?: string;
}

export interface DraftRecapPick {
  pick: number;
  round: 1 | 2;
  playerName: string;
  position?: Position;
  overall?: number;
  archetype?: string;
  note?: string;
}

export interface DraftNightState {
  active: boolean;
  currentPick: number;
  /** @deprecated use userPickNumbers */
  userPickNumber?: number;
  userPickNumbers: number[];
  totalPicks: number;
  userPicksMade: number[];
  userDraftedNames?: string[];
  board: Prospect[];
  takenIds: string[];
  log: DraftNightLogEntry[];
  stakeholderNote: string;
  onClock: boolean;
  classStrength?: DraftClassStrength;
}

export interface TradeProposal {
  partnerTeamId: string;
  incomingPlayers: Player[];
  outgoingPlayerIds: string[];
  incomingPicks: DraftPick[];
  outgoingPickKeys: string[];
}

export interface TradeBlockState {
  playerIds: string[];
  pickKeys: string[];
}

export type TradeProposalStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'countered'
  | 'withdrawn'
  | 'expired';

export interface SubmittedTradeProposal {
  id: string;
  submittedWeek: number;
  season: number;
  partnerTeamId: string;
  partnerTeamName: string;
  proposal: TradeProposal;
  status: TradeProposalStatus;
  partnerAcceptScore: number;
  partnerVerdict: string;
  responseNote?: string;
  expiresWeek: number;
  /** Snapshot of outgoing players at submission time (roster lookup fails after trade). */
  outgoingSnapshot?: { id: string; name: string }[];
}

export interface LeagueTradeBlockListing {
  id: string;
  teamId: string;
  teamName: string;
  assetType: 'player' | 'pick';
  label: string;
  position?: Position;
  overall?: number;
  age?: number;
  salary?: number;
  askingNote: string;
  interestForUser: 'High' | 'Medium' | 'Low';
  shoppingFor: TradeShoppingTag[];
  /** The real player on the partner's roster (Make offer pre-fills him). */
  playerId?: string;
  /** The exact pick on offer (Make offer pre-fills it). */
  pick?: DraftPick;
}

export type TradeShoppingTag =
  | 'draft_picks'
  | 'young_talent'
  | 'veteran_help'
  | 'salary_relief'
  | 'star_power';

export interface TradeNegotiation {
  partnerTeamId: string;
  partnerTeamName: string;
  round: number;
}

export interface TradeMatch {
  id: string;
  partnerTeamId: string;
  partnerTeamName: string;
  incomingPlayer: Player;
  outgoingPlayerId: string;
  outgoingPlayerName: string;
  acceptScore: number;
  verdict: string;
  salaryMatch: boolean;
  valid: boolean;
}

export interface TradeValidation {
  valid: boolean;
  salaryMatch: boolean;
  salaryDelta: number;
  partnerAcceptScore: number;
  partnerVerdict: string;
  capImpact: string;
  capWarnings: string[];
  partnerCapNote: string;
  userProjectedPayroll: number;
  partnerProjectedPayroll: number;
  partnerSalaryMatch: boolean;
  allowedIncoming: number;
  maxIncomingSalary: number;
  salaryMatchNote: string;
  stepienWarning?: string;
  errors: string[];
}

export interface TradeOffer {
  id: string;
  partnerTeam: string;
  partnerTeamId?: string;
  incoming: { description: string; players: Player[]; picks: DraftPick[] };
  outgoing: { description: string; players: Player[]; picks: DraftPick[] };
  analysis: {
    shortTerm: string;
    longTerm: string;
    lockerRoom: string;
    fanReaction: string;
    mediaRisk: string;
    titleOddsDelta: number;
    partnerAcceptScore?: number;
  };
  expiresWeek: number;
  isCounter?: boolean;
  /** Inbound offer generated when you list a player or pick on your block. */
  blockInquiry?: boolean;
  listedAssetKey?: string;
  /** Set when the offer is for a multi-asset package listing. */
  listedAssetKeys?: string[];
}

export interface Coach {
  id: string;
  name: string;
  offensiveSystem: string;
  defensiveSystem: string;
  strengths: string[];
  weaknesses: string[];
  lockerRoom: MoraleLevel;
  starRelationship: MoraleLevel;
  devRating: number;
  playoffRating: number;
  contractYearsRemaining?: number;
  annualSalary?: number;
}

export interface Ownership {
  goal: string;
  evaluation: string;
  risk: string;
  confidence: number;
  patience: number;
}

export interface MediaItem {
  id: string;
  headline: string;
  week: number;
  season: number;
  tone: 'positive' | 'neutral' | 'negative';
}

export interface GameResult {
  opponent: string;
  home: boolean;
  teamScore: number;
  oppScore: number;
  won: boolean;
  note: string;
  gameInWeek?: number;
  /** Quarter-by-quarter [us, them]; sums to the final. */
  quarters?: [number, number][];
  headline?: string;
  turningPoint?: string;
  /** Pre-game win chance (0–100) shown on Game Day. */
  winChance?: number;
}

export interface GameLogEntry extends GameResult {
  id: string;
  season: number;
  week: number;
  topScorer?: { name: string; pts: number };
  topRebounder?: { name: string; reb: number };
  topAssister?: { name: string; ast: number };
}

export interface LeagueStatLeader {
  rank: number;
  playerName: string;
  teamName: string;
  position: Position;
  value: number;
  isUser: boolean;
}

export interface LeagueStatSnapshot {
  ppg: LeagueStatLeader[];
  rpg: LeagueStatLeader[];
  apg: LeagueStatLeader[];
}

export interface CoachCandidate extends Coach {
  askingYears: number;
  reputation: 'Elite' | 'Solid' | 'Risky';
  blurb: string;
}

export interface RFAOffer {
  id: string;
  playerId: string;
  playerName: string;
  offeringTeam: string;
  salary: number;
  years: number;
  status: 'pending' | 'matched' | 'lost';
}

export interface TradeChainLeg {
  teamId: string;
  incomingPlayers: Player[];
  outgoingPlayerIds: string[];
  incomingPicks: DraftPick[];
  outgoingPickKeys: string[];
}

export interface TradeChainProposal {
  facilitatorTeamId: string;
  userToPartner: TradeProposal;
  partnerToFacilitator: TradeProposal;
}

export interface PendingEvent {
  id: string;
  type: 'locker_room' | 'trade_deadline' | 'star_unhappy' | 'ownership' | 'injury' | 'player_demand';
  /** The player behind a personality-driven demand. */
  playerId?: string;
  title: string;
  body: string;
  options: EventOption[];
}

export interface EventOption {
  id: string;
  label: string;
  effects: string;
}

export interface FranchiseMemory {
  id: string;
  season: number;
  week: number;
  text: string;
  type: 'trade' | 'draft' | 'playoff' | 'contract' | 'firing' | 'injury' | 'milestone';
}

export interface CapHold {
  playerId: string;
  name: string;
  amount: number;
}

export interface CapOutlook {
  payroll: number;
  capLimit: number;
  luxuryTaxLine: number;
  secondApron: number;
  inLuxuryTax: boolean;
  inSecondApron: boolean;
  projectedRoom: number;
  /** Room after unsigned Bird-rights holds. */
  effectiveRoom: number;
  /** Live roster salary (may differ from cap sheet during renewals). */
  rosterSalary?: number;
  /** Payroll counted on the cap sheet (excludes unsigned FA salary). */
  capSheetPayroll?: number;
  /** Minimum-salary charge for unfilled roster spots (offseason). */
  incompleteRosterCharge?: number;
  capHoldsTotal: number;
  capHolds: CapHold[];
  deadMoney: number;
  taxBill: number;
  mleAvailable: number;
  mleUsed: boolean;
  roomAvailable: number;
  baeAvailable: number;
  baeUsed: boolean;
  hardCapped: boolean;
  warnings: string[];
}

export type TeamStrategy =
  | 'rebuild'
  | 'tank'
  | 'developing'
  | 'playin'
  | 'contend'
  | 'all_in'
  | 'retool';

export type PlayoffRound = 'First Round' | 'Quarterfinals' | 'Semifinals' | 'Finals' | 'Complete';

export interface LeagueTeam {
  id: string;
  city: string;
  name: string;
  fullName: string;
  market: 'Small' | 'Mid' | 'Large';
  strategy: TeamStrategy;
  wins: number;
  losses: number;
  /** Frozen at end of regular season — used for standings (excludes playoffs). */
  regularWins?: number;
  regularLosses?: number;
  strength: number;
  payroll: number;
  taxAverse: boolean;
  starOverall: number;
  isUser: boolean;
  abbrev: string;
  primaryColor: string;
  /** Season average points scored per game. */
  ppgFor: number;
  /** Season average points allowed per game. */
  ppgAgainst: number;
  /** Games included in ppgFor / ppgAgainst averages. */
  scoreGames: number;
}

export interface PlayoffGameResult {
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  winnerId: string;
  note: string;
  playByPlay: string[];
  starLine?: string;
}

export interface PlayoffSeries {
  id: string;
  round: PlayoffRound;
  higherSeed: { teamId: string; seed: number };
  lowerSeed: { teamId: string; seed: number };
  higherWins: number;
  lowerWins: number;
  games: PlayoffGameResult[];
  complete: boolean;
  winnerId?: string;
  userInvolved: boolean;
}

export interface PlayoffState {
  active: boolean;
  round: PlayoffRound;
  series: PlayoffSeries[];
  /** Completed series from prior rounds — powers the full bracket view. */
  bracketHistory?: PlayoffSeries[];
  userEliminated: boolean;
  userResult?: string;
  championTeamId?: string;
  championName?: string;
}

export interface DraftOrderEntry {
  pick: number;
  city: string;
  name: string;
  teamName: string;
  source: 'lottery' | 'playoff_record';
  /** Pre-lottery slot among non-playoff teams (1 = worst record). */
  expectedPick?: number;
  /** Original owner when this slot was traded (e.g. "Chicago Gale"). */
  via?: string;
}

export interface LeagueMatchup {
  id: string;
  week: number;
  gameInWeek: number;
  homeTeamId: string;
  awayTeamId: string;
  /** Set when this league matchup has been applied to team records. */
  played?: boolean;
}

export interface League {
  teams: LeagueTeam[];
  season: number;
  draftOrder?: DraftOrderEntry[];
  draftLotteryLog?: string[];
  schedule?: LeagueMatchup[];
  /** Final regular-season table of the previous season — shown until the new season tips off. */
  lastSeasonStandings?: { season: number; teams: LeagueTeam[] };
  /** Full rosters keyed by city|name — powers league-wide sim. */
  rosters?: Record<string, Player[]>;
  /** League transaction log (AI trades, signings, retirements, GM hires), newest first. */
  moves?: LeagueMove[];
}

export interface LeagueMove {
  season: number;
  week?: number;
  kind: 'trade' | 'signing' | 'departure' | 'retirement' | 'gm';
  text: string;
}

/** One finished season of the user's GM career. */
export interface CareerSeason {
  season: number;
  team: string;
  wins: number;
  losses: number;
  /** Playoff outcome, e.g. 'Champions', 'Finals exit', 'Missed playoffs'. */
  result: string;
}

export interface GmCareer {
  seasons: CareerSeason[];
  firings: number;
}

export interface JobOffer {
  teamId: string;
  teamName: string;
  record: string;
  strategy: TeamStrategy;
  bestPlayer: string;
  /** What the new owner wants. */
  pitch: string;
  /** Starting job security there. */
  security: number;
}

export interface JobMarket {
  season: number;
  status: 'fired' | 'courted';
  offers: JobOffer[];
  /** Set once the user has answered (accepted a job or stayed). */
  resolved?: boolean;
}

export type FreeAgentPriority = 'winning' | 'money' | 'role' | 'market';

export interface FreeAgent {
  id: string;
  firstName: string;
  lastName: string;
  age: number;
  position: Position;
  overall: number;
  potential: number;
  askingSalary: number;
  askingYears: number;
  priorities: FreeAgentPriority[];
  interest: number;
  topOfferTeam?: string;
  /** Competing team's annual offer when the market has a leader. */
  rivalOfferSalary?: number;
  /** Approximate number of teams in the bidding (drives difficulty). */
  suitorCount?: number;
  /** Failed pitches by your front office — each one hardens the rival's position. */
  userPitchAttempts?: number;
  scoutNote: string;
  archetype: string;
  signed: boolean;
  /** Personality carried over when a player hits free agency. */
  traits?: PlayerTrait[];
  /** Where they played last season — league-wide FA pool. */
  formerTeam?: string;
}

export type PitchType = 'max_offer' | 'team_friendly' | 'win_now' | 'featured_role';

export interface SeasonReview {
  grade: string;
  ownershipVerdict: string;
  primaryIssue?: string;
  offseasonPriority: string;
}

export interface GamePlan {
  pace: 'slow' | 'normal' | 'fast';
  focus: 'inside' | 'balanced' | 'threes';
  defense: 'drop' | 'switch' | 'trap';
  rotation: 8 | 9 | 10;
}

export interface Franchise {
  id: string;
  leagueTeamId: string;
  city: string;
  name: string;
  market: 'Small' | 'Mid' | 'Large';
  record: { wins: number; losses: number };
  /** Snapshot when the regular season ends — standings and UI use this during playoffs. */
  regularSeasonRecord?: { wins: number; losses: number };
  season: number;
  week: number;
  phase: SeasonPhase;
  roster: Player[];
  draftPicks: DraftPick[];
  coach: Coach;
  ownership: Ownership;
  fanMood: MoraleLevel;
  lockerRoom: MoraleLevel;
  window: WindowStatus;
  coreAge: number;
  cap: CapOutlook;
  jobSecurity: number;
  starHappiness: MoraleLevel;
  starHappinessReason?: string;
  playoffOdds: number;
  titleOdds: number;
  media: MediaItem[];
  memory: FranchiseMemory[];
  pendingEvents: PendingEvent[];
  tradeOffers: TradeOffer[];
  tradeBlock: TradeBlockState;
  submittedProposals: SubmittedTradeProposal[];
  tradeNegotiation?: TradeNegotiation | null;
  draftBoard: Prospect[];
  draftPickNumber?: number;
  draftStash?: StashedPlayer[];
  gmName: string;
  strategyIdentity: string;
  playoffs?: PlayoffState;
  freeAgents: FreeAgent[];
  freeAgencyDay?: number;
  seasonReview?: SeasonReview;
  madePlayoffs: boolean;
  ghosts: FranchiseGhost[];
  draftNight?: DraftNightState;
  draftRecap?: DraftRecapPick[];
  lastPlayoffPbp?: string[];
  pendingCounter?: TradeOffer | null;
  gameLog: GameLogEntry[];
  coachMarket: CoachCandidate[];
  rfaOffers: RFAOffer[];
  leagueStats?: LeagueStatSnapshot;
  startingFive: string[];
  gamesThisWeek: number;
  /** Persistent coaching plan used by every game the user plays or sims. */
  gamePlan?: GamePlan;
  /** Players sitting out the next game for rest (cleared after each game). */
  restTonight?: string[];
  /** -20 to +20 — ticket price vs league default. */
  ticketPriceBias?: number;
  /** 1–10 scouting / player development spend. */
  scoutingBudget?: number;
  /** Players released in renewals — enter FA pool when it opens. */
  pendingFreeAgents?: Player[];
  /** Scripted career start — drives roster shape and sim difficulty. */
  scenarioId?: ScenarioId | null;
  /** True once the scenario roster reshape has been applied — it must only ever run once. */
  scenarioShaped?: boolean;
  /** Narrative beats already triggered — keyed by beat id. */
  careerBeatsSeen?: string[];
  /** Season when this scenario career began — gates window progression. */
  scenarioStartSeason?: number;
  /** Last season the competitive window tier was allowed to rise. */
  scenarioLastWindowSeason?: number;
  /** User team scoring averages from games you actually sim. */
  teamScoring?: { ppgFor: number; ppgAgainst: number; games: number };
  /** The GM's career across every team managed. */
  career?: GmCareer;
  /** Firing or outside job offers after a season. */
  jobMarket?: JobMarket;
}

export type ScenarioId =
  | 'aging_contender'
  | 'lottery_rebuild'
  | 'stuck_middle'
  | 'small_market_star';

export interface Scenario {
  id: ScenarioId;
  title: string;
  hook: string;
  briefing: string;
  firstDecision: string;
  franchise: Omit<Franchise, 'id'>;
}

export type ScreenId =
  | 'home'
  | 'roster'
  | 'trade'
  | 'draft'
  | 'cap'
  | 'development'
  | 'coach'
  | 'media'
  | 'history'
  | 'ghosts'
  | 'playoffs'
  | 'free_agency'
  | 'contract_renewals'
  | 'league'
  | 'results'
  | 'play_game'
  | 'schedule'
  | 'finances';
