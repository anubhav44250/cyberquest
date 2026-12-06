import { createAdminClient } from "@/lib/supabase/admin";

export type XpSourceType =
  | "task"
  | "quiz"
  | "scenario"
  | "investigation"
  | "puzzle"
  | "monthly"
  | "monthly_mini"
  | "streak"
  | "achievement"
  | "admin_adjustment";

export interface AwardXpInput {
  userId: string;
  amount: number;
  sourceType: XpSourceType;
  sourceId?: string | null;
  subKey?: string;
  description: string;
}

export interface AwardResult {
  awarded: boolean;
  xpAdded: number;
  duplicate: boolean;
}

/**
 * Grants XP on the server via xp_transactions.
 * Unique partial index in PostgreSQL guarantees duplicate completions
 * for the same challenge/quiz/achievement cannot award XP twice.
 */
export async function awardXpOnce(input: AwardXpInput): Promise<AwardResult> {
  if (input.amount <= 0) {
    return { awarded: false, xpAdded: 0, duplicate: false };
  }

  const admin = createAdminClient();
  const { error } = await admin.from("xp_transactions").insert({
    user_id: input.userId,
    amount: Math.floor(input.amount),
    source_type: input.sourceType,
    source_id: input.sourceId ?? null,
    sub_key: input.subKey ?? "",
    description: input.description,
  });

  if (error) {
    // 23505 = unique_violation (duplicate reward blocked at DB level)
    if (error.code === "23505") {
      return { awarded: false, xpAdded: 0, duplicate: true };
    }
    throw new Error(`Failed to record XP transaction: ${error.message}`);
  }

  return { awarded: true, xpAdded: Math.floor(input.amount), duplicate: false };
}

/**
 * Updates daily streak in user_streaks using UTC calendar date.
 */
export async function recordDailyActivity(userId: string): Promise<{
  currentStreak: number;
  longestStreak: number;
  streakUpdated: boolean;
}> {
  const admin = createAdminClient();
  const todayStr = new Date().toISOString().slice(0, 10);
  const yesterdayDate = new Date();
  yesterdayDate.setUTCDate(yesterdayDate.getUTCDate() - 1);
  const yesterdayStr = yesterdayDate.toISOString().slice(0, 10);

  const { data: existing } = await admin
    .from("user_streaks")
    .select("current_streak, longest_streak, last_active_date, active_dates")
    .eq("user_id", userId)
    .maybeSingle();

  if (!existing) {
    await admin.from("user_streaks").insert({
      user_id: userId,
      current_streak: 1,
      longest_streak: 1,
      last_active_date: todayStr,
      active_dates: [todayStr],
    });
    return { currentStreak: 1, longestStreak: 1, streakUpdated: true };
  }

  if (existing.last_active_date === todayStr) {
    return {
      currentStreak: existing.current_streak,
      longestStreak: existing.longest_streak,
      streakUpdated: false,
    };
  }

  const nextStreak =
    existing.last_active_date === yesterdayStr ? existing.current_streak + 1 : 1;
  const nextLongest = Math.max(existing.longest_streak, nextStreak);
  const existingDates = Array.isArray(existing.active_dates)
    ? (existing.active_dates as string[])
    : [];
  const updatedDates = Array.from(new Set([...existingDates, todayStr])).slice(-60);

  await admin
    .from("user_streaks")
    .update({
      current_streak: nextStreak,
      longest_streak: nextLongest,
      last_active_date: todayStr,
      active_dates: updatedDates,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);

  return {
    currentStreak: nextStreak,
    longestStreak: nextLongest,
    streakUpdated: true,
  };
}

/**
 * Evaluates and unlocks any achievements the user has newly earned.
 * Returns unlocked achievement titles.
 */
export async function evaluateAchievements(userId: string): Promise<string[]> {
  const admin = createAdminClient();

  const [
    { data: allAchievements },
    { data: unlockedRows },
    { data: quizAttempts },
    { data: challengeSubs },
    { data: streakRow },
    { data: monthlyLb },
  ] = await Promise.all([
    admin.from("achievements").select("*"),
    admin.from("user_achievements").select("achievement_id").eq("user_id", userId),
    admin.from("quiz_attempts").select("quiz_id, percentage").eq("user_id", userId),
    admin
      .from("challenge_submissions")
      .select("challenge_type, challenge_id, status")
      .eq("user_id", userId)
      .eq("status", "completed"),
    admin.from("user_streaks").select("current_streak, longest_streak").eq("user_id", userId).maybeSingle(),
    admin.rpc("get_leaderboard", { p_scope: "monthly", p_limit: 10 }),
  ]);

  if (!allAchievements?.length) return [];

  const unlockedSet = new Set((unlockedRows ?? []).map((r) => r.achievement_id));

  // Count completed puzzles that fall into cryptography categories
  const completedPuzzleIds = (challengeSubs ?? [])
    .filter((s) => s.challenge_type === "puzzle")
    .map((s) => s.challenge_id);

  let cryptoPuzzleCount = 0;
  if (completedPuzzleIds.length > 0) {
    const { data: solvedPuzzles } = await admin
      .from("puzzles")
      .select("id, category")
      .in("id", completedPuzzleIds);

    cryptoPuzzleCount = (solvedPuzzles ?? []).filter((p) =>
      ["Cryptography", "Caesar Cipher", "Base64 Decoding", "Binary & Hexadecimal"].includes(
        p.category
      )
    ).length;
  }

  const passedQuiz80Count = new Set(
    (quizAttempts ?? [])
      .filter((a) => Number(a.percentage) >= 80)
      .map((a) => a.quiz_id)
  ).size;

  const passedAnyQuizCount = new Set(
    (quizAttempts ?? [])
      .filter((a) => Number(a.percentage) >= 60)
      .map((a) => a.quiz_id)
  ).size;

  const scenariosSolved = (challengeSubs ?? []).filter(
    (s) => s.challenge_type === "scenario"
  ).length;
  const tasksSolved = (challengeSubs ?? []).filter(
    (s) => s.challenge_type === "task"
  ).length;
  const investigationsSolved = (challengeSubs ?? []).filter(
    (s) => s.challenge_type === "investigation"
  ).length;
  const puzzlesSolved = completedPuzzleIds.length;
  const totalCompletions =
    passedAnyQuizCount + tasksSolved + scenariosSolved + investigationsSolved + puzzlesSolved;

  const bestStreak = Math.max(
    streakRow?.current_streak ?? 0,
    streakRow?.longest_streak ?? 0
  );

  const inMonthlyTop10 =
    Array.isArray(monthlyLb) &&
    monthlyLb.some((row: { user_id: string; monthly_xp: number }) => row.user_id === userId && row.monthly_xp > 0);

  const newlyUnlocked: string[] = [];

  for (const ach of allAchievements) {
    if (unlockedSet.has(ach.id)) continue;

    let qualified = false;
    switch (ach.criteria_type) {
      case "total_completions":
        qualified = totalCompletions >= ach.criteria_value;
        break;
      case "investigations_solved":
        qualified = investigationsSolved >= ach.criteria_value;
        break;
      case "crypto_puzzles_solved":
        qualified = cryptoPuzzleCount >= ach.criteria_value;
        break;
      case "streak_days":
        qualified = bestStreak >= ach.criteria_value;
        break;
      case "monthly_top_10":
        qualified = inMonthlyTop10;
        break;
      case "quizzes_passed_80":
        qualified = passedQuiz80Count >= ach.criteria_value;
        break;
      case "scenarios_solved":
        qualified = scenariosSolved >= ach.criteria_value;
        break;
      case "puzzles_solved":
        qualified = puzzlesSolved >= ach.criteria_value;
        break;
      default:
        qualified = false;
    }

    if (qualified) {
      const { error: unlockErr } = await admin.from("user_achievements").insert({
        user_id: userId,
        achievement_id: ach.id,
      });

      if (!unlockErr) {
        newlyUnlocked.push(ach.title);
        if (ach.xp_bonus > 0) {
          await awardXpOnce({
            userId,
            amount: ach.xp_bonus,
            sourceType: "achievement",
            sourceId: ach.id,
            description: `Unlocked achievement: ${ach.title}`,
          });
        }
      }
    }
  }

  return newlyUnlocked;
}
