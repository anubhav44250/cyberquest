#!/usr/bin/env node
/**
 * Idempotent Server-Side Super Admin Bootstrap Script
 * Usage: node scripts/bootstrap-admin.mjs
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and ADMIN_EMAIL
 * from environment variables or .env.local and assigns 'super_admin' ONLY
 * to the verified user matching ADMIN_EMAIL.
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();

if (!supabaseUrl || !serviceRoleKey) {
  console.error("ERROR: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.");
  process.exit(1);
}

if (!adminEmail) {
  console.error("ERROR: ADMIN_EMAIL environment variable is not set.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  console.log(`[CyberQuest Bootstrap] Checking authorized Super Admin email: ${adminEmail}`);

  let matchedUser = null;
  let page = 1;
  const perPage = 200;

  while (!matchedUser) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) {
      console.error("ERROR listing auth users:", error.message);
      process.exit(1);
    }
    const users = data?.users || [];
    matchedUser = users.find(
      (u) => (u.email || "").trim().toLowerCase() === adminEmail
    );
    if (users.length < perPage) break;
    page += 1;
  }

  if (!matchedUser) {
    console.error(
      `No registered account found for ADMIN_EMAIL (${adminEmail}). Register this email first, then re-run bootstrap.`
    );
    process.exit(1);
  }

  // Ensure profile and streak rows exist
  const username =
    adminEmail.split("@")[0].replace(/[^a-z0-9_.-]/g, "") ||
    `admin_${matchedUser.id.slice(0, 6)}`;

  await supabase.from("profiles").upsert(
    {
      id: matchedUser.id,
      email: adminEmail,
      username,
    },
    { onConflict: "id", ignoreDuplicates: true }
  );

  await supabase.from("user_streaks").upsert(
    {
      user_id: matchedUser.id,
      current_streak: 0,
      longest_streak: 0,
    },
    { onConflict: "user_id", ignoreDuplicates: true }
  );

  // Check existing role for idempotency
  const { data: existingRole } = await supabase
    .from("roles")
    .select("role")
    .eq("user_id", matchedUser.id)
    .maybeSingle();

  if (existingRole?.role === "super_admin") {
    console.log(`[CyberQuest Bootstrap] Idempotent check: ${adminEmail} is already super_admin.`);
    return;
  }

  const { error: roleErr } = await supabase.from("roles").upsert(
    {
      user_id: matchedUser.id,
      role: "super_admin",
      assigned_by: matchedUser.id,
    },
    { onConflict: "user_id" }
  );

  if (roleErr) {
    console.error("ERROR assigning super_admin role:", roleErr.message);
    process.exit(1);
  }

  console.log(`[CyberQuest Bootstrap] Successfully assigned super_admin to ${adminEmail} (${matchedUser.id}).`);
}

main();
