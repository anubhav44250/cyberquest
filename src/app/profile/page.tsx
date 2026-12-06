import { Trophy, Zap, Award, ClipboardCheck, ShieldCheck } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { getLevelInfo } from "@/lib/gamification/levels";
import { formatXp } from "@/lib/utils";
import { AppShell } from "@/components/layout/app-shell";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ProfileEditor } from "@/components/profile/profile-editor";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await requireUser("/profile");
  const admin = createAdminClient();

  const [
    { data: quizAttempts },
    { data: challengeSubs },
    { data: unlockedRows },
    { data: leaderboardRows },
  ] = await Promise.all([
    admin
      .from("quiz_attempts")
      .select("id, quiz_id, score, max_score, percentage, passed, xp_awarded, completed_at, quizzes(title)")
      .eq("user_id", session.userId)
      .order("completed_at", { ascending: false })
      .limit(15),
    admin
      .from("challenge_submissions")
      .select("id, challenge_type, challenge_id, status, score, xp_awarded, completed_at, updated_at")
      .eq("user_id", session.userId)
      .order("updated_at", { ascending: false })
      .limit(20),
    admin
      .from("user_achievements")
      .select("unlocked_at, achievements(title, description, category, xp_bonus)")
      .eq("user_id", session.userId)
      .order("unlocked_at", { ascending: false }),
    admin.rpc("get_leaderboard", { p_scope: "global", p_limit: 100 }),
  ]);

  const myRank =
    (leaderboardRows ?? []).find(
      (r: { user_id: string; rank: number }) => r.user_id === session.userId
    )?.rank ?? null;

  const levelInfo = getLevelInfo(session.profile.total_xp);

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        {/* Profile Header Card */}
        <Card className="border-neutral-800 bg-gradient-to-br from-[#0a0a0a] to-[#0a0a0a]">
          <CardContent className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              {session.profile.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={session.profile.avatar_url}
                  alt={session.profile.username}
                  className="h-16 w-16 rounded-2xl object-cover border border-white/40"
                />
              ) : (
                <div className="h-16 w-16 rounded-2xl border border-white/40 bg-white/10 flex items-center justify-center text-2xl font-bold text-white uppercase">
                  {session.profile.username.slice(0, 2)}
                </div>
              )}

              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold text-neutral-100">
                    {session.profile.full_name || session.profile.username}
                  </h1>
                  <Badge variant="default">@{session.profile.username}</Badge>
                  <Badge variant="cyan">{session.profile.skill_level}</Badge>
                </div>
                <div className="text-xs text-neutral-400">
                  {session.profile.college_name || "No college set"} &bull;{" "}
                  {session.email}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 shrink-0">
              <div className="rounded-xl border border-neutral-800 bg-[#000000] p-3 text-center">
                <div className="text-[11px] text-neutral-400">Rank</div>
                <div className="text-lg font-bold font-mono text-neutral-200">
                  {myRank ? `#${myRank}` : "—"}
                </div>
              </div>
              <div className="rounded-xl border border-neutral-800 bg-[#000000] p-3 text-center">
                <div className="text-[11px] text-neutral-400">Total XP</div>
                <div className="text-lg font-bold font-mono text-white">
                  {formatXp(session.profile.total_xp)}
                </div>
              </div>
              <div className="rounded-xl border border-neutral-800 bg-[#000000] p-3 text-center">
                <div className="text-[11px] text-neutral-400">Level</div>
                <div className="text-lg font-bold font-mono text-neutral-200">
                  {levelInfo.current.level}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Edit Own Profile */}
          <div className="lg:col-span-6 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Profile Settings</CardTitle>
                <CardDescription>
                  Update your public handle, campus affiliation, and bio. XP and role permissions are server-managed.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ProfileEditor
                  initial={{
                    username: session.profile.username,
                    fullName: session.profile.full_name ?? "",
                    collegeName: session.profile.college_name ?? "",
                    avatarUrl: session.profile.avatar_url ?? "",
                    skillLevel: session.profile.skill_level,
                    bio: session.profile.bio ?? "",
                  }}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-white" />
                  Level Progress
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-neutral-300 font-medium">
                    Level {levelInfo.current.level}: {levelInfo.current.title}
                  </span>
                  <span className="font-mono text-white">
                    {levelInfo.progressPercent}%
                  </span>
                </div>
                <Progress value={levelInfo.progressPercent} />
              </CardContent>
            </Card>
          </div>

          {/* Achievements + Histories */}
          <div className="lg:col-span-6 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-neutral-200" />
                  Unlocked Achievements ({unlockedRows?.length ?? 0})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {!unlockedRows || unlockedRows.length === 0 ? (
                  <p className="text-xs text-neutral-500">
                    Complete your first quiz, puzzle, or investigation to unlock achievements!
                  </p>
                ) : (
                  unlockedRows.map((row, idx) => {
                    const ach = row.achievements as unknown as {
                      title: string;
                      description: string;
                      xp_bonus: number;
                    } | null;
                    if (!ach) return null;
                    return (
                      <div
                        key={idx}
                        className="rounded-lg border border-white/40 bg-white/10 p-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-neutral-100">{ach.title}</div>
                          <div className="text-neutral-300">{ach.description}</div>
                        </div>
                        <Badge variant="default" className="font-mono shrink-0">
                          +{ach.xp_bonus} XP
                        </Badge>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-neutral-200" />
                  Quiz History
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {!quizAttempts || quizAttempts.length === 0 ? (
                  <p className="text-xs text-neutral-500">No quiz attempts yet.</p>
                ) : (
                  quizAttempts.map((a) => {
                    const quizRel = a.quizzes as unknown as { title: string } | null;
                    return (
                      <div
                        key={a.id}
                        className="flex items-center justify-between rounded-lg border border-neutral-800 bg-[#0a0a0a] px-3 py-2 text-xs"
                      >
                        <div>
                          <div className="font-medium text-neutral-200">
                            {quizRel?.title ?? "Quiz"}
                          </div>
                          <div className="text-neutral-500">
                            {Math.round(Number(a.percentage))}% ({a.score}/{a.max_score})
                          </div>
                        </div>
                        <Badge variant={a.passed ? "default" : "rose"} className="font-mono">
                          {a.xp_awarded > 0 ? `+${a.xp_awarded} XP` : a.passed ? "Passed" : "Review"}
                        </Badge>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-white" />
                  Challenge History
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {!challengeSubs || challengeSubs.length === 0 ? (
                  <p className="text-xs text-neutral-500">No challenge activity yet.</p>
                ) : (
                  challengeSubs.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-lg border border-neutral-800 bg-[#0a0a0a] px-3 py-2 text-xs"
                    >
                      <div className="capitalize text-neutral-200">
                        {s.challenge_type} &bull;{" "}
                        <span className="text-neutral-400">{s.status.replace("_", " ")}</span>
                      </div>
                      <span className="font-mono text-white flex items-center gap-1">
                        <Zap className="h-3 w-3" />+{s.xp_awarded} XP
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
