"use client";

import React, { useState } from "react";
import { Trophy, GraduationCap, CalendarClock, Flame, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatXp } from "@/lib/utils";
import { LEVELS } from "@/lib/gamification/levels";

export interface LeaderboardEntry {
  user_id: string;
  username: string;
  full_name: string | null;
  college_name: string | null;
  skill_level: string;
  total_xp: number;
  current_level: number;
  monthly_xp: number;
  current_streak: number;
  rank: number;
}

export interface CollegeEntry {
  college_name: string;
  member_count: number;
  total_xp: number;
  avg_xp: number;
  rank: number;
}

export function LeaderboardView({
  currentUserId,
  globalBoard,
  monthlyBoard,
  collegeBoard,
  settings,
}: {
  currentUserId: string;
  globalBoard: LeaderboardEntry[];
  monthlyBoard: LeaderboardEntry[];
  collegeBoard: CollegeEntry[];
  settings: {
    season_name: string;
    scoring_rules_summary: string;
    show_college_leaderboard: boolean;
    min_xp_to_rank: number;
  };
}) {
  const [tab, setTab] = useState<"global" | "monthly" | "college">("global");

  const activeRows = tab === "monthly" ? monthlyBoard : globalBoard;

  return (
    <div className="space-y-6">
      <Card className="border-neutral-800 bg-[#0a0a0a]">
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-xs text-neutral-300">
            <Info className="h-4 w-4 text-neutral-200 shrink-0" />
            <div>
              <span className="font-semibold text-neutral-200">{settings.season_name}: </span>
              <span>{settings.scoring_rules_summary}</span>
            </div>
          </div>
          {settings.min_xp_to_rank > 0 && (
            <Badge variant="secondary" className="font-mono">
              Min XP to Rank: {settings.min_xp_to_rank}
            </Badge>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-nowrap sm:flex-wrap gap-2 overflow-x-auto no-scrollbar pb-1">
        <Button
          variant={tab === "global" ? "default" : "secondary"}
          onClick={() => setTab("global")}
          className="shrink-0"
        >
          <Trophy className="h-4 w-4" />
          Global Leaderboard
        </Button>
        <Button
          variant={tab === "monthly" ? "default" : "secondary"}
          onClick={() => setTab("monthly")}
          className="shrink-0"
        >
          <CalendarClock className="h-4 w-4" />
          Monthly XP Leaderboard
        </Button>
        {settings.show_college_leaderboard && (
          <Button
            variant={tab === "college" ? "default" : "secondary"}
            onClick={() => setTab("college")}
            className="shrink-0"
          >
            <GraduationCap className="h-4 w-4" />
            College Leaderboard
          </Button>
        )}
      </div>

      {tab === "college" ? (
        <Card key="college" className="animate-tab-enter">
          <CardHeader>
            <CardTitle>University &amp; College Standings</CardTitle>
            <CardDescription>
              Cumulative verified XP across registered college cohorts
            </CardDescription>
          </CardHeader>
          <CardContent>
            {collegeBoard.length === 0 ? (
              <p className="text-sm text-neutral-400 py-6 text-center">
                No college affiliations recorded yet. Add your college in My Profile to represent your campus!
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-neutral-800 text-left text-xs text-neutral-400">
                      <th className="py-3 pr-4">Rank</th>
                      <th className="py-3 pr-4">College / Institution</th>
                      <th className="py-3 pr-4">Analysts</th>
                      <th className="py-3 pr-4">Avg XP</th>
                      <th className="py-3 text-right">Total XP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800/70">
                    {collegeBoard.map((c) => (
                      <tr key={c.college_name} className="hover:bg-neutral-900/50">
                        <td className="py-3 pr-4 font-mono text-neutral-400">#{c.rank}</td>
                        <td className="py-3 pr-4 font-medium text-neutral-100">
                          {c.college_name}
                        </td>
                        <td className="py-3 pr-4 text-neutral-300 font-mono">
                          {c.member_count}
                        </td>
                        <td className="py-3 pr-4 text-neutral-300 font-mono">
                          {formatXp(Math.round(Number(c.avg_xp)))}
                        </td>
                        <td className="py-3 text-right font-mono text-white font-semibold">
                          {formatXp(Number(c.total_xp))} XP
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card key={tab} className="animate-tab-enter">
          <CardHeader>
            <CardTitle>
              {tab === "monthly" ? "Monthly XP Rankings" : "Global All-Time Rankings"}
            </CardTitle>
            <CardDescription>
              Top 10 performers receive elite recognition
            </CardDescription>
          </CardHeader>
          <CardContent>
            {activeRows.length === 0 ? (
              <p className="text-sm text-neutral-400 py-6 text-center">
                No analysts ranked yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-neutral-800 text-left text-xs text-neutral-400">
                      <th className="py-3 pr-4">Rank</th>
                      <th className="py-3 pr-4">Analyst</th>
                      <th className="py-3 pr-4">Level</th>
                      <th className="py-3 pr-4">College</th>
                      <th className="py-3 pr-4">Streak</th>
                      <th className="py-3 text-right">
                        {tab === "monthly" ? "Monthly XP" : "Total XP"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800/70">
                    {activeRows.map((row) => {
                      const isMe = row.user_id === currentUserId;
                      const lvlTitle =
                        LEVELS.find((l) => l.level === row.current_level)?.title ??
                        "Cyber Rookie";
                      const xpVal =
                        tab === "monthly" ? Number(row.monthly_xp) : row.total_xp;
                      return (
                        <tr
                          key={row.user_id}
                          className={
                            isMe
                              ? "bg-white/10"
                              : "hover:bg-neutral-900/50"
                          }
                        >
                          <td className="py-3 pr-4 font-mono">
                            <span
                              className={
                                row.rank <= 3
                                  ? "text-neutral-200 font-bold"
                                  : row.rank <= 10
                                  ? "text-white font-semibold"
                                  : "text-neutral-400"
                              }
                            >
                              #{row.rank}
                            </span>
                          </td>
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-neutral-100">
                                @{row.username}
                              </span>
                              {isMe && <Badge variant="default">You</Badge>}
                              {row.rank <= 10 && (
                                <Badge variant="cyan" className="text-[10px]">
                                  Top 10
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="py-3 pr-4 text-xs text-neutral-300">
                            Lvl {row.current_level} &bull; {lvlTitle}
                          </td>
                          <td className="py-3 pr-4 text-xs text-neutral-400">
                            {row.college_name || "Independent"}
                          </td>
                          <td className="py-3 pr-4 text-xs font-mono text-neutral-200">
                            <span className="inline-flex items-center gap-1">
                              <Flame className="h-3.5 w-3.5" />
                              {row.current_streak}d
                            </span>
                          </td>
                          <td className="py-3 text-right font-mono text-white font-semibold">
                            {formatXp(xpVal)} XP
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
