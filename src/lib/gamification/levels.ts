export interface LevelDefinition {
  level: number;
  title: string;
  minXp: number;
  nextXp: number | null;
  badgeColor: string;
}

export const LEVELS: LevelDefinition[] = [
  { level: 1, title: "Cyber Rookie", minXp: 0, nextXp: 250, badgeColor: "text-neutral-400" },
  { level: 2, title: "Digital Explorer", minXp: 250, nextXp: 600, badgeColor: "text-neutral-300" },
  { level: 3, title: "Security Analyst", minXp: 600, nextXp: 1100, badgeColor: "text-neutral-200" },
  { level: 4, title: "Threat Hunter", minXp: 1100, nextXp: 1800, badgeColor: "text-neutral-100" },
  { level: 5, title: "Cyber Investigator", minXp: 1800, nextXp: 2700, badgeColor: "text-white" },
  { level: 6, title: "Ethical Hacker", minXp: 2700, nextXp: 3900, badgeColor: "text-white" },
  { level: 7, title: "Security Expert", minXp: 3900, nextXp: 5500, badgeColor: "text-white" },
  { level: 8, title: "Cyber Guardian", minXp: 5500, nextXp: null, badgeColor: "text-white" },
];

export function getLevelInfo(xp: number): {
  current: LevelDefinition;
  next: LevelDefinition | null;
  progressPercent: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  let current = LEVELS[0];
  for (const lvl of LEVELS) {
    if (safeXp >= lvl.minXp) {
      current = lvl;
    }
  }

  const next = LEVELS.find((l) => l.level === current.level + 1) ?? null;
  if (!next) {
    return {
      current,
      next: null,
      progressPercent: 100,
      xpIntoLevel: safeXp - current.minXp,
      xpForNextLevel: 0,
    };
  }

  const span = next.minXp - current.minXp;
  const into = safeXp - current.minXp;
  const progressPercent = Math.min(100, Math.max(0, Math.round((into / span) * 100)));

  return {
    current,
    next,
    progressPercent,
    xpIntoLevel: into,
    xpForNextLevel: next.minXp - safeXp,
  };
}
