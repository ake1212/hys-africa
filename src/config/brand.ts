// Single place for names, copy and pilot settings.
// Placeholder look: swap colours in globals.css (:root) once final brand
// assets are available.

export const brand = {
  name: "Africa Youth Talent League",
  product: "Youth Talent & Innovation Challenge",
  shortName: "Talent League",
  tagline: "Show what you can do. Grow what you can build.",
  description:
    "A year-round talent league where young Africans solve practical problems, earn verified portfolios and reach real opportunities.",
  pilot: {
    country: "Kenya",
    timezone: "Africa/Nairobi",
    minAge: 18,
    maxAge: 35,
  },
} as const;

export type TrackSlug = "agriculture" | "digital" | "energy";

export const tracks: {
  slug: TrackSlug;
  name: string;
  short: string;
  blurb: string;
  examples: string[];
}[] = [
  {
    slug: "agriculture",
    name: "Agriculture, Food & Water",
    short: "Agri & Water",
    blurb:
      "Help farmers grow more, waste less and use water wisely.",
    examples: [
      "Cut post-harvest spoilage at a local market",
      "Low-cost irrigation for a smallholder plot",
      "Track water use for a community borehole",
    ],
  },
  {
    slug: "digital",
    name: "Digital Tech, Software & AI",
    short: "Digital & AI",
    blurb:
      "Build digital tools that solve everyday problems for people and small businesses.",
    examples: [
      "Simple bookkeeping for a kiosk owner",
      "An SMS tool that reminds patients of clinic visits",
      "Use AI to sort and answer customer questions",
    ],
  },
  {
    slug: "energy",
    name: "Renewable Energy & Climate",
    short: "Energy & Climate",
    blurb:
      "Find clean-energy and waste solutions that work in your community.",
    examples: [
      "Solar charging for a market stall",
      "Turn organic waste into fuel or compost",
      "Cut cooking-fuel costs for a household",
    ],
  },
];

export const stages = [
  { name: "Discovery Challenges", when: "Weekly", who: "Individuals", purpose: "Try new skills, build confidence and find your interests." },
  { name: "Institution & Community Qualifiers", when: "Monthly", who: "Individuals & small teams", purpose: "Earn a place in the advanced rounds." },
  { name: "Regional Leagues", when: "Quarterly", who: "Teams", purpose: "Solve bigger problems and show teamwork." },
  { name: "National Championship", when: "Annually", who: "Selected teams", purpose: "Develop and defend your solution before partners." },
] as const;

export const rubric = [
  { area: "Practical execution & technical quality", weight: 25 },
  { area: "Understanding of the problem", weight: 15 },
  { area: "Creativity & originality", weight: 15 },
  { area: "Feasibility & sustainability", weight: 15 },
  { area: "Potential value or impact", weight: 15 },
  { area: "Communication & teamwork", weight: 10 },
  { area: "Process, documentation & integrity", weight: 5 },
] as const;

// Interests & skills check (onboarding). Keys are stored; labels shown.
export const skillOptions = [
  { key: "building", label: "Building & making things" },
  { key: "repair", label: "Fixing & repairing" },
  { key: "coding", label: "Coding & software" },
  { key: "data", label: "Data & numbers" },
  { key: "research", label: "Research & investigating" },
  { key: "design", label: "Design & drawing" },
  { key: "business", label: "Business & money" },
  { key: "farming", label: "Farming & food" },
  { key: "energy", label: "Electrical & energy" },
  { key: "writing", label: "Writing & storytelling" },
  { key: "presenting", label: "Presenting & persuading" },
  { key: "leading", label: "Organising & leading people" },
] as const;

export const occupationLabels = {
  student: "Student",
  employed: "Employed",
  self_employed: "Self-employed / running a business",
  seeking_work: "Looking for work",
  other: "Something else",
} as const;

export const genderLabels = {
  female: "Female",
  male: "Male",
  other: "Another gender",
  prefer_not_to_say: "Prefer not to say",
} as const;

export const orgTypeLabels = {
  institution: "School, college or training centre",
  community: "Community group",
} as const;
