export interface ResearchPillarConfig {
  id: string;
  order: number;
  title: string;
  guidingPrompts: string[];
}

export const RESEARCH_PILLARS: ResearchPillarConfig[] = [
  {
    id: "problem-user-need",
    order: 1,
    title: "Problem & User Need",
    guidingPrompts: [
      "Who has this problem specifically?",
      "How acute and frequent is the pain?",
      "What workarounds exist today, and why do they fall short?",
    ],
  },
  {
    id: "market-timing",
    order: 2,
    title: "Market & Timing",
    guidingPrompts: [
      "What is the target audience size and shape?",
      "What market or behavioral shifts make this relevant now?",
    ],
  },
  {
    id: "competitors-alternatives",
    order: 3,
    title: "Competitors & Alternatives",
    guidingPrompts: [
      "Who are the direct competitors and indirect substitutes?",
      "What are the incumbents' blind spots?",
    ],
  },
  {
    id: "technology-feasibility",
    order: 4,
    title: "Existing Technology & Feasibility",
    guidingPrompts: [
      "What enabling technology makes this possible?",
      "What are the build-vs-buy options, technical bottlenecks, and moats?",
    ],
  },
  {
    id: "business-model-distribution",
    order: 5,
    title: "Business Model & Distribution",
    guidingPrompts: [
      "How does the product capture value and what do unit economics look like?",
      "What are the primary go-to-market and distribution channels?",
    ],
  },
  {
    id: "risks-constraints",
    order: 6,
    title: "Risks & Constraints",
    guidingPrompts: [
      "What regulatory, legal, or adoption hurdles exist?",
      "What are the kill-switch assumptions that could invalidate this idea?",
    ],
  },
];

export const PILLAR_MAP = new Map(RESEARCH_PILLARS.map((p) => [p.id, p]));
