export type GameId = "deep-cut" | "size-estimator" | "rival-duel";
export type GameMode = "india" | "international";
export type PlayableGameType = "deep-cut" | "size-estimator";

export interface GameRegistryEntry {
  id: GameId;
  title: string;
  subtitle: string;
  badge: string;
  description: string;
  route: string;
  image: string;
  imageAlt: string;
  modes: readonly GameMode[];
  roundCount: number;
  maxScore: number;
  unitLabel: string;
  accentLabel: string;
  supportsFriendDuel: boolean;
}

export const GAMES_REGISTRY: readonly GameRegistryEntry[] = [
  {
    id: "deep-cut",
    title: "Deep Cut",
    subtitle: "Rarity Dive · 7 Prompts",
    badge: "Flagship",
    description:
      "Forget the obvious answer. Every valid reply sinks down our calibrated strata gauge — common picks stay near the surface, obscure truths reach 1,000 meters.",
    route: "/games/deep-cut",
    image: "/images/game-deep-cut.webp",
    imageAlt:
      "Antique brushed-brass oceanographic depth dial resting on dark basalt stone beside archival index cards and a fountain pen",
    modes: ["india", "international"],
    roundCount: 7,
    maxScore: 7000,
    unitLabel: "m",
    accentLabel: "Max 7,000 m",
    supportsFriendDuel: true,
  },
  {
    id: "size-estimator",
    title: "True Scale",
    subtitle: "Caliper Challenge · 7 Prompts",
    badge: "Precision",
    description:
      "Slide the machined vernier caliper to judge real heights, spans, distances, and areas against an architectural reference anchor.",
    route: "/games/size-estimator",
    image: "/images/game-true-scale.webp",
    imageAlt:
      "Precision brushed stainless-steel vernier caliper and brass dividers resting on dark walnut wood and charcoal drafting linen",
    modes: ["india", "international"],
    roundCount: 7,
    maxScore: 7000,
    unitLabel: "pts",
    accentLabel: "Max 7,000 pts",
    supportsFriendDuel: true,
  },
  {
    id: "rival-duel",
    title: "Rival Duel",
    subtitle: "Head-to-Head · Same 7 Questions",
    badge: "Multiplayer",
    description:
      "Challenge a friend online with a 6-character room code, send an async invite link, or hand off the same device in Pass & Play across Deep Cut or True Scale.",
    route: "/games/rival-duel",
    image: "/images/game-rival-duel.webp",
    imageAlt:
      "Matte obsidian-ceramic and weathered brushed-brass game tokens facing each other across wool felt with blank ledger cards",
    modes: ["india", "international"],
    roundCount: 7,
    maxScore: 7000,
    unitLabel: "pts",
    accentLabel: "Live · Async · Local",
    supportsFriendDuel: true,
  },
];

export const UPCOMING_SLOTS: readonly {
  title: string;
  tag: string;
  note: string;
}[] = [
  {
    title: "Chrono Index",
    tag: "Archive Slot",
    note: "Place historical milestones on a tactile brass timeline.",
  },
  {
    title: "Atlas Bearing",
    tag: "Archive Slot",
    note: "Triangulate distant cities by compass bearing and distance.",
  },
];
