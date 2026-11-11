export type Format = "BP" | "AP";
export type Stage = "preliminary" | "semifinal" | "final";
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
export interface Debate {
  id: Id;
  room: string;
  teamIds: Id[];
  judgeIds: Id[];
  chairId?: Id;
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
  status: "draft" | "released" | "completed";
  debates: Debate[];
  pointSnapshot: Record<Id, number>;
  pullups: Id[];
  manualChanges: string[];
  reviewRequired: boolean;
}
export interface Tournament {
  id: Id;
  slug: string;
  name: string;
  format: Format;
  prelimCount: number;
  ruleVersion: string;
  version: number;
  status: "setup" | "running" | "completed";
  teams: Team[];
  judges: Judge[];
  rounds: Round[];
  break?: { seeds: Id[]; reason: string; reviewRequired: boolean };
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
  rounds: {
    id: Id;
    index: number;
    stage: Stage;
    status: Round["status"];
    debates: {
      id: Id;
      room: string;
      teams: { id: Id; name: string; position: string; swing: boolean }[];
      judges: string[];
      motion?: string;
      result?: {
        ranks?: Id[];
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
