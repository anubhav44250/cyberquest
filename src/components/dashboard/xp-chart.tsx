"use client";

import React from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

export interface ActivityPoint {
  label: string;
  xp: number;
}

export function XpProgressChart({ data }: { data: ActivityPoint[] }) {
  if (!data.length) {
    return (
      <div className="h-52 flex items-center justify-center text-xs text-neutral-500 border border-dashed border-neutral-800 rounded-lg">
        Complete a task, quiz, or challenge to plot your XP activity curve.
      </div>
    );
  }

  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="xpFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#ffffff" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#ffffff" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
          <XAxis
            dataKey="label"
            stroke="#737373"
            fontSize={11}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke="#737373"
            fontSize={11}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#0a0a0a",
              borderColor: "rgba(255,255,255,0.25)",
              borderRadius: "8px",
              fontSize: "12px",
              color: "#ffffff",
            }}
          />
          <Area
            type="monotone"
            dataKey="xp"
            stroke="#ffffff"
            strokeWidth={2}
            fill="url(#xpFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
