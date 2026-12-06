"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Puzzle, Zap, CheckCircle2, ArrowRight, Search } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge, difficultyBadgeVariant } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export interface PuzzleCatalogItem {
  id: string;
  title: string;
  category: string;
  difficulty: string;
  prompt: string;
  base_points: number;
  solved: boolean;
  earnedXp: number;
}

export function PuzzleCatalog({ items }: { items: PuzzleCatalogItem[] }) {
  const [search, setSearch] = useState("");
  const [difficulty, setDifficulty] = useState("All");
  const [category, setCategory] = useState("All");

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(items.map((i) => i.category)))],
    [items]
  );

  const filtered = useMemo(() => {
    return items.filter((p) => {
      const matchDiff = difficulty === "All" || p.difficulty === difficulty;
      const matchCat = category === "All" || p.category === category;
      const matchSearch =
        !search.trim() ||
        p.title.toLowerCase().includes(search.toLowerCase()) ||
        p.category.toLowerCase().includes(search.toLowerCase()) ||
        p.prompt.toLowerCase().includes(search.toLowerCase());
      return matchDiff && matchCat && matchSearch;
    });
  }, [items, search, difficulty, category]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-neutral-500 absolute left-3 top-3" />
          <Input
            placeholder="Search puzzles (Caesar, Base64, XOR, Logs, Packets, Forensics)..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-10 rounded-lg border border-neutral-700/80 bg-[#0a0a0a] px-3 text-sm text-neutral-200"
        >
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
          className="h-10 rounded-lg border border-neutral-700/80 bg-[#0a0a0a] px-3 text-sm text-neutral-200"
        >
          <option value="All">All Difficulties</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((p) => (
          <Card
            key={p.id}
            className="task-pop-card flex flex-col justify-between"
          >
            <CardHeader>
              <div className="flex items-center justify-between gap-2 mb-1">
                <Badge variant="cyan">{p.category}</Badge>
                <Badge variant={difficultyBadgeVariant(p.difficulty)}>
                  {p.difficulty}
                </Badge>
              </div>
              <CardTitle className="flex items-center gap-2 pt-1">
                <Puzzle className="h-4 w-4 text-white shrink-0" />
                {p.title}
              </CardTitle>
              <CardDescription className="line-clamp-3">{p.prompt}</CardDescription>
            </CardHeader>

            <CardContent className="pt-0 space-y-4">
              <div className="flex items-center justify-between text-xs border-t border-neutral-800/80 pt-3">
                {p.solved ? (
                  <span className="flex items-center gap-1 text-white font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Solved (+{p.earnedXp} XP)
                  </span>
                ) : (
                  <span className="text-neutral-500">Interactive Workspace</span>
                )}
                <span className="font-mono text-white flex items-center gap-1">
                  <Zap className="h-3.5 w-3.5" />
                  Up to {p.base_points} XP
                </span>
              </div>

              <Button
                asChild
                className="w-full"
                variant={p.solved ? "outline" : "default"}
              >
                <Link href={`/puzzles/${p.id}`}>
                  {p.solved ? "Review Solution" : "Open Puzzle Lab"}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
