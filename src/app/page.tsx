import Link from "next/link";
import {
  Shield,
  ClipboardCheck,
  ShieldAlert,
  Search,
  Puzzle,
  Trophy,
  CalendarClock,
  ArrowRight,
  Lock,
  CheckCircle2,
  Terminal,
  ListChecks,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getCurrentSession } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { LEVELS } from "@/lib/gamification/levels";

const MODULES = [
  {
    icon: ListChecks,
    title: "Guided Tasks (Beginner → Advanced)",
    description:
      "Structured hands-on cybersecurity missions progressing from Linux permissions & Nmap scans to Cloud IAM and forensics.",
    badge: "12 Guided Tasks",
  },
  {
    icon: ClipboardCheck,
    title: "Cybersecurity Quizzes & Tests",
    description:
      "Timed adaptive assessments across 12 security domains including OWASP Top 10, Linux, Cryptography, Cloud Security, and Incident Response.",
    badge: "12 Security Domains",
  },
  {
    icon: ShieldAlert,
    title: "Real-World Cyber Scenarios",
    description:
      "Step into a SOC analyst seat. Triage phishing headers, impossible-travel alerts, C2 beacons, S3 exposures, and ransomware outbreaks.",
    badge: "SOC Simulation",
  },
  {
    icon: Search,
    title: "Mystery & Investigation Cases",
    description:
      "Cross-reference digital evidence boards, suspect alibis, and system timelines to unmask insider leaks and compromised accounts.",
    badge: "Detective Mode",
  },
  {
    icon: Puzzle,
    title: "Technical Cyber Puzzles",
    description:
      "Crack Caesar & Vigenere ciphers, XOR streams, Base64 payloads, Apache logs, packet captures, and forensic magic bytes.",
    badge: "10 Puzzle Tracks",
  },
  {
    icon: CalendarClock,
    title: "Monthly Competitions & Ranks",
    description:
      "Race against the live monthly countdown, clear weekly mini-challenges, and climb global and college leaderboards.",
    badge: "Live Leaderboard",
  },
];

export default async function HomePage() {
  const configured = isSupabaseConfigured();
  const session = configured ? await getCurrentSession() : null;

  return (
    <div className="min-h-screen bg-cyber-grid flex flex-col">
      {/* Navbar */}
      <header className="border-b border-neutral-800 bg-black/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-black">
              <Shield className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-white">
              Cyber<span className="text-neutral-400">Quest</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            {session ? (
              <Button asChild>
                <Link href="/dashboard">
                  Go to Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button variant="ghost" asChild>
                  <Link href="/login">Sign In</Link>
                </Button>
                <Button asChild>
                  <Link href="/register">
                    Start Training
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 sm:pt-16 sm:pb-20 lg:pt-24 lg:pb-24">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-5 sm:space-y-6">
              <Badge variant="cyan" className="px-3 py-1 text-[11px] sm:text-xs">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                Safe Simulated Lab &bull; Server-Verified XP
              </Badge>

              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.08]">
                Investigate Breaches.{" "}
                <span className="text-neutral-400">
                  Master Cyber Defense.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-neutral-400 max-w-2xl leading-relaxed">
                CyberQuest blends guided Beginner-to-Advanced tasks, SOC incident triage, detective-style digital forensics, technical puzzles, and competitive college leaderboards in a distraction-free monochrome workspace.
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4 pt-2">
                <Button size="lg" asChild className="accent-glow w-full sm:w-auto">
                  <Link href={session ? "/dashboard" : "/register"}>
                    {session ? "Resume Operations" : "Create Free Analyst Account"}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild className="w-full sm:w-auto">
                  <Link href="/login">Sign In to Workspace</Link>
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-3 sm:gap-4 pt-5 border-t border-neutral-800 max-w-lg">
                <div>
                  <div className="text-lg sm:text-2xl font-bold font-mono text-white">12+</div>
                  <div className="text-[11px] sm:text-xs text-neutral-400">Security Domains</div>
                </div>
                <div>
                  <div className="text-lg sm:text-2xl font-bold font-mono text-white">Beg → Adv</div>
                  <div className="text-[11px] sm:text-xs text-neutral-400">Guided Lab Tasks</div>
                </div>
                <div>
                  <div className="text-lg sm:text-2xl font-bold font-mono text-white">8 Tiers</div>
                  <div className="text-[11px] sm:text-xs text-neutral-400">Rookie to Guardian</div>
                </div>
              </div>
            </div>

            {/* Interactive Preview Card */}
            <div className="lg:col-span-5">
              <Card className="border-neutral-800 bg-[#0a0a0a] accent-glow overflow-hidden">
                <div className="border-b border-neutral-800 bg-neutral-950 px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-mono text-neutral-300">
                    <Terminal className="h-4 w-4 text-white" />
                    <span>CASE-CQ-101 // LIVE TRIAGE BRIEF</span>
                  </div>
                  <Badge variant="default">Investigating</Badge>
                </div>
                <CardContent className="p-5 space-y-4 font-mono text-xs">
                  <div className="rounded-lg bg-black border border-neutral-800 p-3 space-y-1.5 text-neutral-300">
                    <div className="text-white font-semibold">$ inspect-auth --user elena.vance</div>
                    <div>[01:38:11] VPN_AUTH src=198.51.100.204 geo=Dallas-VPS</div>
                    <div>[01:45:29] ARTIFACTORY_GET 4.2GB status=200</div>
                    <div className="text-neutral-200 border-l-2 border-white pl-2">
                      ! ANOMALY: Physical badge exit recorded at 17:32 Austin HQ
                    </div>
                  </div>
                  <div className="space-y-2 font-sans">
                    <div className="flex items-center justify-between text-xs text-neutral-400">
                      <span>Analyst Verdict Accuracy</span>
                      <span className="text-white font-semibold font-mono">+220 XP Reward</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-neutral-300">
                      <CheckCircle2 className="h-4 w-4 text-white shrink-0" />
                      <span>All evidence simulated in isolated read-only sandboxes</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* Core Modules Grid */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
          <div className="mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Complete Training Architecture
            </h2>
            <p className="text-neutral-400 mt-2">
              Every completion is validated server-side with automatic achievement and streak tracking.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <Card
                  key={mod.title}
                  className="task-pop-card"
                >
                  <CardHeader>
                    <div className="flex items-center justify-between mb-2">
                      <div className="h-10 w-10 rounded-lg bg-neutral-900 border border-neutral-800 flex items-center justify-center">
                        <Icon className="h-5 w-5 text-white" />
                      </div>
                      <Badge variant="secondary">{mod.badge}</Badge>
                    </div>
                    <CardTitle>{mod.title}</CardTitle>
                    <CardDescription>{mod.description}</CardDescription>
                  </CardHeader>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Level Progression Strip */}
        <section className="border-t border-neutral-800 bg-[#050505] py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                  <Trophy className="h-5 w-5" />
                  Analyst Career Progression
                </h2>
                <p className="text-neutral-400 text-sm mt-1">
                  Earn XP through guided tasks, quizzes, scenarios, mysteries, puzzles, and monthly competitions.
                </p>
              </div>
              <Button variant="outline" asChild>
                <Link href="/register">Begin at Level 1</Link>
              </Button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {LEVELS.map((lvl) => (
                <div
                  key={lvl.level}
                  className="rounded-xl border border-neutral-800 bg-black p-3.5 text-center space-y-1"
                >
                  <div className="text-[11px] font-mono text-neutral-500">
                    LVL {lvl.level}
                  </div>
                  <div className={`text-xs font-semibold ${lvl.badgeColor}`}>
                    {lvl.title}
                  </div>
                  <div className="text-[11px] font-mono text-neutral-400">
                    {lvl.minXp}+ XP
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-neutral-800 py-6 text-center text-xs text-neutral-500">
        CyberQuest &bull; Safe Educational Cybersecurity Training Platform
      </footer>
    </div>
  );
}
