import Link from "next/link";
import { Search, Zap, CheckCircle2, ArrowRight } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge, difficultyBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function InvestigationsPage() {
  const session = await requireUser("/investigations");
  const admin = createAdminClient();

  const [{ data: cases }, { data: subs }] = await Promise.all([
    admin
      .from("investigations")
      .select("id, case_number, title, category, difficulty, briefing, xp_reward")
      .eq("is_published", true)
      .order("created_at", { ascending: true }),
    admin
      .from("challenge_submissions")
      .select("challenge_id, status")
      .eq("user_id", session.userId)
      .eq("challenge_type", "investigation"),
  ]);

  const statusMap = new Map((subs ?? []).map((s) => [s.challenge_id, s.status]));

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-100">
            Mystery &amp; Investigation Cases
          </h1>
          <p className="text-sm text-neutral-400 mt-1">
            Collect digital evidence, compare logs, question alibis, and file your final forensic case report.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {(cases ?? []).map((c) => {
            const solved = statusMap.get(c.id) === "completed";
            return (
              <Card
                key={c.id}
                className="task-pop-card flex flex-col justify-between"
              >
                <CardHeader>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <Badge variant="cyan" className="font-mono">
                      {c.case_number}
                    </Badge>
                    <Badge variant={difficultyBadgeVariant(c.difficulty)}>
                      {c.difficulty}
                    </Badge>
                  </div>
                  <CardTitle className="flex items-center gap-2 pt-1">
                    <Search className="h-4 w-4 text-white shrink-0" />
                    {c.title}
                  </CardTitle>
                  <CardDescription className="line-clamp-3">
                    {c.briefing}
                  </CardDescription>
                </CardHeader>

                <CardContent className="pt-0 space-y-4">
                  <div className="flex items-center justify-between text-xs border-t border-neutral-800/80 pt-3">
                    {solved ? (
                      <span className="flex items-center gap-1 text-white font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Case Closed
                      </span>
                    ) : (
                      <span className="text-neutral-500">{c.category}</span>
                    )}
                    <span className="font-mono text-white flex items-center gap-1">
                      <Zap className="h-3.5 w-3.5" />+{c.xp_reward} XP
                    </span>
                  </div>

                  <Button
                    asChild
                    className="w-full"
                    variant={solved ? "outline" : "default"}
                  >
                    <Link href={`/investigations/${c.id}`}>
                      {solved ? "Reopen Case File" : "Open Case File"}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
