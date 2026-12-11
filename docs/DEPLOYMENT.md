# Koto $0/Month Deployment Guide

Deploy Koto in ~5 minutes on **Supabase Free Tier** + **Vercel Hobby** with **$0/month** ongoing cost.

## Step 1: Create a Supabase Project (Free Tier)

1. Go to [supabase.com](https://supabase.com) and create a new project on the **Free** plan.
2. Open the **SQL Editor** and run the three migrations in order:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_rls_and_share_rpcs.sql`
   - `supabase/migrations/0003_members_splits_and_drive.sql`
3. In **Authentication -> Providers**:
   - Ensure **Email** (password & magic link) is enabled.
   - Optionally enable **Google OAuth** using a free Google Cloud OAuth 2.0 Client ID and set the authorized redirect URI to `https://<your-project-ref>.supabase.co/auth/v1/callback`.
4. Copy your **Project URL** and **anon public key** from **Project Settings -> API**.

## Step 2: Deploy to Vercel (Hobby Plan)

1. Push this repository to GitHub.
2. Import the repository in [vercel.com](https://vercel.com) on the **Hobby** plan.
3. Add the following Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://<your-project-ref>.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `<your-anon-key>`
   - `NEXT_PUBLIC_APP_URL` = `https://<your-vercel-domain>.vercel.app`
   - `GEMINI_API_KEY` *(optional)* = Google AI Studio free-tier key for enhanced unstructured text parsing (Koto works 100% without it).
4. Deploy!

## Step 3: Update Supabase Auth Redirect URLs

In Supabase **Authentication -> URL Configuration**:
- Set **Site URL** to `https://<your-vercel-domain>.vercel.app`.
- Add `https://<your-vercel-domain>.vercel.app/auth/callback` (and `http://localhost:3000/auth/callback` for local dev) to **Redirect URLs**.

## Step 4: Enable Supabase Free Tier Keepalive

Supabase Free Tier projects pause after 7 days of inactivity. This repository includes `.github/workflows/supabase-keepalive.yml`, which pings Supabase every 5 days.

To activate it:
1. In your GitHub repository, go to **Settings -> Secrets and variables -> Actions**.
2. Add repository secrets:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. The workflow runs automatically every 5 days (`0 9 */5 * *`) and can also be triggered manually via **workflow_dispatch**.

## Step 5: (Optional, 3 Minutes) Enable Free Google Drive Photo Vault

Koto works 100% without Google Drive credentials (showing a calm setup card in **Cloud & Storage**). To enable personal Google Drive photo uploads at **$0/month**:

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. Enable the **Google Drive API** under **APIs & Services -> Library**.
3. Configure **OAuth consent screen** (External, Testing or Production) and add the non-sensitive scope `https://www.googleapis.com/auth/drive.file` (plus `userinfo.email`).
4. Under **Credentials -> Create Credentials -> OAuth client ID** (Web application), add authorized redirect URIs:
   - `http://localhost:3000/api/cloud/google/callback` (local dev)
   - `https://<your-vercel-domain>.vercel.app/api/cloud/google/callback` (production)
5. Generate a 32-byte hex encryption key:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
6. Add `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `CLOUD_TOKEN_ENCRYPTION_KEY` to `.env.local` and Vercel Environment Variables.
