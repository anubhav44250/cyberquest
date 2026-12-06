import Link from "next/link";
import { ShieldAlert, Zap, CheckCircle2, ArrowRight } from "lucide-react";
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

export default async function ScenariosPage() {
  const session = await requireUser("/scenarios");
  const admin = createAdminClient();

  const [{ data: scenarios }, { data: subs }] = await Promise.all([
    admin
      .from("scenarios")
      .select("id, title, category, difficulty, summary, xp_reward")
      .eq("is_published", true)
      .order("created_at", { ascending: true }),
    admin
      .from("challenge_submissions")
      .select("challenge_id, status")
      .eq("user_id", session.userId)
      .eq("challenge_type", "scenario"),
  ]);

  const statusMap = new Map(
    (subs ?? []).map((s) => [s.challenge_id, s.status])
  );

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-100">
            Real-World Cyber Scenarios
          </h1>
          <p className="text-sm text-neutral-400 mt-1">
            Step into a simulated SOC analyst role to triage phishing, account takeovers, network intrusions, cloud breaches, and ransomware.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {(scenarios ?? []).map((sc) => {
            const solved = statusMap.get(sc.id) === "completed";
            return (
              <Card
                key={sc.id}
                className="task-pop-card flex flex-col justify-between"
              >
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <Badge variant="cyan">{sc.category}</Badge>
                    <Badge variant={difficultyBadgeVariant(sc.difficulty)}>
                      {sc.difficulty}
                    </Badge>
                  </div>
                  <CardTitle className="flex items-center gap-2 pt-1">
                    <ShieldAlert className="h-4 w-4 text-white shrink-0" />
                    {sc.title}
                  </CardTitle>
                  <CardDescription>{sc.summary}</CardDescription>
                </CardHeader>

                <CardContent className="pt-0 space-y-4">
                  <div className="flex items-center justify-between text-xs border-t border-neutral-800/80 pt-3">
                    {solved ? (
                      <span className="flex items-center gap-1 text-white font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Resolved
                      </span>
                    ) : (
                      <span className="text-neutral-500">Simulated Incident</span>
                    )}
                    <span className="font-mono text-white flex items-center gap-1">
                      <Zap className="h-3.5 w-3.5" />+{sc.xp_reward} XP
                    </span>
                  </div>

                  <Button
                    asChild
                    className="w-full"
                    variant={solved ? "outline" : "default"}
                  >
                    <Link href={`/scenarios/${sc.id}`}>
                      {solved ? "Review Incident" : "Investigate Incident"}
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
