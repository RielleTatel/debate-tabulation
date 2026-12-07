export type Format = "BP" | "AP";
export type Stage = "preliminary" | "elimination";
export type Id = string;
export interface Speaker {
  id: Id;
  name: string;
}
export interface Team {
  id: Id;
  name: string;
  institution: string;
  speakers: Speaker[];
  swing?: boolean;
}
export interface Judge {
  id: Id;
  name: string;
  baseScore?: number;
}
export interface Vote {
  judgeId: Id;
  winnerId: Id;
  scores?: Record<Id, number>;
  replies?: Record<Id, { speakerId: Id; score: number }>;
}
export interface Ballot {
  speakers?: Record<Id, Id[]>;
  iron?: Id[];
  ranks?: Id[];
  // The two teams leaving a BP elimination room other than the final.
  advancing?: Id[];
  scores?: Record<Id, number>;
  votes?: Vote[];
  winnerId?: Id;
}
export interface Result {
  ballot: Ballot;
  version: number;
  confirmedAt: string;
}
export interface Revision {
  result: Result;
  reason: string;
  correctedAt: string;
}
export type JudgeFeedbackKind =
  | "panellist-to-chair"
  | "chair-to-panellist"
  | "team-to-oralist";
export interface JudgeFeedbackAssignment {
  kind: JudgeFeedbackKind;
  sourceId: Id;
  judgeId: Id;
}
export interface JudgeFeedback extends JudgeFeedbackAssignment {
  score: number;
  comment: string;
}
export interface Debate {
  id: Id;
  room: string;
  teamIds: Id[];
  judgeIds: Id[];
  chairId?: Id;
  oralistId?: Id;
  judgeFeedback?: JudgeFeedback[];
  bracket: number;
  motion: string;
  draft?: Ballot;
  result?: Result;
  revisions: Revision[];
}
export interface Round {
  id: Id;
  index: number;
  stage: Stage;
  // Elimination rounds are named from the final back, as in Tabbycat.
  name?: string;
  // Seeds that skip a partial elimination round.
  byes?: Id[];
  status: "draft" | "released" | "completed";
  debates: Debate[];
  pointSnapshot: Record<Id, number>;
  pullups: Id[];
  manualChanges: string[];
  reviewRequired: boolean;
  judgeFeedbackWeight?: number;
}
export interface Tournament {
  id: Id;
  slug: string;
  name: string;
  format: Format;
  prelimCount: number;
  // Older tournaments have no stored size and keep the top-four break.
  breakSize?: number;
  ruleVersion: string;
  version: number;
  status: "setup" | "running" | "completed";
  teams: Team[];
  judges: Judge[];
  rounds: Round[];
  break?: { seeds: Id[]; reason: string; reviewRequired: boolean };
  judgeBreak?: { roundId: Id; judgeIds: Id[] };
  winnerId?: Id;
  createdAt: string;
}
export interface TeamStanding {
  teamId: Id;
  name: string;
  institution: string;
  rank: number;
  points: number;
  wins: number;
  played: number;
  speakerTotal: number;
  averageMargin: number;
  firsts: number;
  seconds: number;
  thirds: number;
  opponentPoints: number;
  tied: boolean;
  swing: boolean;
}
export interface SpeakerStanding {
  speakerId: Id;
  name: string;
  team: string;
  rank: number;
  score: number;
  average: number;
  stdev: number;
  speeches: number;
}
export interface Standings {
  teams: TeamStanding[];
  speakers: SpeakerStanding[];
  replies: SpeakerStanding[];
}
export interface TeamHistory {
  positions: number[];
  government: number;
  opponents: Id[];
  pullups: number;
}
export interface Workspace {
  tournament: Tournament;
  standings: Standings;
  histories: Record<Id, TeamHistory>;
  roundResults: {
    roundId: Id;
    debateId: Id;
    teamId: Id;
    place: number;
    points: number;
    speakerTotal: number;
  }[];
}
export interface PublicPage {
  name: string;
  format: Format;
  slug: string;
  status: Tournament["status"];
  breakSize: number;
  rounds: {
    id: Id;
    index: number;
    stage: Stage;
    name?: string;
    final: boolean;
    status: Round["status"];
    debates: {
      id: Id;
      room: string;
      teams: {
        id: Id;
        name: string;
        position: string;
        swing: boolean;
        emoji: string;
      }[];
      judges: string[];
      motion?: string;
      result?: {
        ranks?: Id[];
        advancing?: Id[];
        winnerId?: Id;
        votes?: { teamId: Id; count: number }[];
      };
    }[];
  }[];
  standings: Standings;
  champion?: string;
}
export interface Command {
  type: string;
  [key: string]: unknown;
}
// An iron person's second speech is marked under its own key.
export const speechKeys = (ids: Id[]): string[] =>
  ids.map((id, i) => (ids.indexOf(id) === i ? id : `${id}:iron`));
export const positions = (format: Format): string[] =>
  format === "BP" ? ["OG", "OO", "CG", "CO"] : ["Government", "Opposition"];
const teamEmojiPalette = [
  "🦊",
  "🐙",
  "🐝",
  "🐢",
  "🦉",
  "🐳",
  "🦄",
  "🐼",
  "🦁",
  "🐸",
  "🐧",
  "🐨",
  "🦋",
  "🐬",
  "🦀",
  "🐯",
  "🐰",
  "🦒",
  "🐘",
  "🦩",
  "🦔",
  "🐺",
  "🦓",
  "🐊",
  "🦦",
  "🦥",
  "🦘",
  "🐒",
  "🦚",
  "🦜",
  "🦤",
  "🪿",
  "🐞",
  "🦗",
  "🐌",
  "🐠",
  "🦈",
  "🐡",
  "🦑",
  "🪼",
  "🦫",
  "🦨",
  "🦬",
  "🦙",
  "🦏",
  "🦛",
  "🐪",
  "🐫",
  "🦌",
  "🐎",
  "🐖",
  "🐄",
  "🐕",
  "🐈",
  "🐇",
  "🦢",
  "🐣",
  "🐥",
  "🦎",
  "🐍",
  "🦂",
  "🐉",
  "🦖",
  "🦕",
] as const;

// Team order is persisted in the tournament record, so this gives a stable
// visual marker across rounds without adding presentation data to storage.
export const teamEmoji = (index: number): string => {
  const first = teamEmojiPalette[index % teamEmojiPalette.length],
    cycle = Math.floor(index / teamEmojiPalette.length);
  return cycle
    ? `${first}${teamEmojiPalette[cycle % teamEmojiPalette.length]}`
    : first;
};
export const breakSize = (t: Pick<Tournament, "breakSize">): number =>
  t.breakSize ?? 4;
const isPow2 = (n: number) =>
  Number.isInteger(n) && n >= 1 && (n & (n - 1)) === 0;
// As in Tabbycat, any AP break of two or more works, while a BP break must
// be four or six times a power of two so that rooms stay full.
export function breakSizeProblem(format: Format, size: number) {
  if (!Number.isInteger(size) || size < 2)
    return "The break needs at least two teams.";
  if (format === "BP" && !isPow2(size / 4) && !isPow2(size / 6))
    return "A BP break must be 4, 6, 8, 12, 16, 24, 32… teams so every room is full.";
}
export const eliminationRoundCount = (format: Format, size: number) =>
  Math.ceil(Math.log2(format === "BP" ? size / 2 : size));
const eliminationNames = [
  "Grand Final",
  "Semifinals",
  "Quarterfinals",
  "Octofinals",
  "Double-Octofinals",
  "Triple-Octofinals",
];
export const eliminationName = (remaining: number) =>
  eliminationNames[remaining] ?? "Elimination round";
// The final is the one elimination room that no seed skips.
export const isFinal = (round: Pick<Round, "stage" | "debates" | "byes">) =>
  round.stage === "elimination" &&
  round.debates.length === 1 &&
  !round.byes?.length;
