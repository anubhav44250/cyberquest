"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";

export function ProfileEditor({
  initial,
}: {
  initial: {
    username: string;
    fullName: string;
    collegeName: string;
    avatarUrl: string;
    skillLevel: string;
    bio: string;
  };
}) {
  const router = useRouter();
  const [username, setUsername] = useState(initial.username);
  const [fullName, setFullName] = useState(initial.fullName);
  const [collegeName, setCollegeName] = useState(initial.collegeName);
  const [avatarUrl, setAvatarUrl] = useState(initial.avatarUrl);
  const [skillLevel, setSkillLevel] = useState(initial.skillLevel);
  const [bio, setBio] = useState(initial.bio);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          fullName,
          collegeName,
          avatarUrl,
          skillLevel,
          bio,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update profile.");
        return;
      }
      setMessage("Profile saved successfully.");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-4">
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-neutral-700 bg-neutral-900 p-3 text-xs text-neutral-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {message && (
        <div className="flex items-center gap-2 rounded-lg border border-white/40 bg-white/10 p-3 text-xs text-white">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-neutral-300">Username</label>
          <Input
            required
            minLength={3}
            maxLength={30}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-neutral-300">Full Name</label>
          <Input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-neutral-300">
            College / Organization
          </label>
          <Input
            value={collegeName}
            onChange={(e) => setCollegeName(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-neutral-300">Skill Level</label>
          <select
            value={skillLevel}
            onChange={(e) => setSkillLevel(e.target.value)}
            className="flex h-10 w-full rounded-lg border border-neutral-700/80 bg-[#0a0a0a] px-3 py-2 text-sm text-neutral-100"
          >
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
            <option value="Expert">Expert</option>
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-neutral-300">
          Profile Picture URL
        </label>
        <Input
          placeholder="https://..."
          value={avatarUrl}
          onChange={(e) => setAvatarUrl(e.target.value)}
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-neutral-300">Analyst Bio</label>
        <Textarea
          placeholder="Share your security interests (Blue Team, AppSec, Forensics)..."
          value={bio}
          onChange={(e) => setBio(e.target.value)}
        />
      </div>

      <Button type="submit" disabled={saving}>
        <Save className="h-4 w-4" />
        {saving ? "Saving..." : "Save Profile Changes"}
      </Button>
    </form>
  );
}
