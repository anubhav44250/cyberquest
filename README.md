# CyberQuest – Interactive Cybersecurity Learning & Challenge Platform

CyberQuest is a full-stack cybersecurity learning platform built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **Supabase (Auth, PostgreSQL, RLS)**, **Recharts**, and **Lucide React**.

## Features
- **Quizzes & Tests**: 12 cybersecurity domains, Beginner/Intermediate/Advanced, Multiple-Choice/True-False/Scenario questions, countdown timers, instant validation, explanations, and XP rewards.
- **Real-World Cyber Scenarios**: Phishing Investigation, Suspicious Login, Network Intrusion, Data Breach Investigation, Website Vulnerability, and Ransomware Incident.
- **Mystery & Investigation Challenges**: Detective evidence locker, side-by-side comparison, suspect dossiers, timeline reconstruction, progressive hints, and final forensic case report.
- **Cybersecurity Puzzles**: Caesar cipher, Base64, Binary/Hex, XOR, Apache logs, Network packets, Logic & RBAC, Password Security, and Digital Forensics with an interactive decoder scratchpad.
- **Monthly Challenges & Competitions**: Live countdown timer, weekly mini-challenges, monthly XP leaderboard, college standings, and winner archive.
- **Super Admin System (`/admin`)**: Protected RBAC console for managing users, roles, XP adjustments, quizzes, scenarios, investigations, puzzles, monthly competitions, leaderboard settings, and announcements.

## Setup & Deployment

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables** (`.env.local`):
   Copy `.env.example` to `.env.local` and fill in your Supabase project credentials and authorized `ADMIN_EMAIL`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   ADMIN_EMAIL=you@yourdomain.com
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```

3. **Apply Supabase SQL Migrations**:
   Run the three SQL files in order inside the Supabase SQL Editor (or via Supabase CLI):
   - `supabase/migrations/001_schema.sql`
   - `supabase/migrations/002_rls_and_functions.sql`
   - `supabase/migrations/003_seed_content.sql`

4. **Initialize your Super Admin account**:
   - Register an account on `/register` using the exact email configured in `ADMIN_EMAIL` (and confirm email if email verification is enabled).
   - Automatic server-side promotion occurs upon verified registration/login.
   - You can also run the idempotent CLI bootstrap at any time:
     ```bash
     npm run bootstrap:admin
     ```

5. **Run locally**:
   ```bash
   npm run dev
   ```
