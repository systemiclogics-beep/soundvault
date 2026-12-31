# SoundVault — Personal Music Player (Supabase + PWA)

A personal cloud music player powered by **Supabase Storage** (1 GB free, **no credit card required**) and an installable **Progressive Web App (PWA)** for Android & desktop.

## Features
- **Zero-Card Cloud Storage** — Upload `.mp3`, `.m4a`, `.aac`, `.flac`, `.wav`, `.ogg`, `.opus`, `.webm` to Supabase Storage
- **Smooth Streaming** — Native HTTP `Range` seeking
- **Search & Filters** — Instant search by title, artist, or album + All / Favorites / Offline Saved tabs
- **Two Ways to Download**:
  - **Save Offline in App** (caches audio inside the PWA for airplane-mode playback)
  - **Download File to Device** (saves the original audio file to your phone/PC Downloads folder)
- **Sleep Mode & Lock-Screen Controls** — Media Session API for Android lock-screen & Bluetooth earbuds
- **Local Files Mode** — Play songs directly from your device anytime

---

## Step-by-Step Setup (No Credit Card Needed)

### 1. Run the SQL Setup in Supabase
1. Open your Supabase project (`soundvault`).
2. Go to **SQL Editor → New Query**.
3. Copy and paste the contents of `supabase-setup.sql` and click **Run**.
   *(This creates the `music` storage bucket, `tracks` table, and permissions in one step.)*

### 2. Copy Your Supabase URL & Key
1. Go to **Project Settings → Data API** and copy your **Project URL** (`https://xxxx.supabase.co`).
2. Go to **Project Settings → API Keys** and copy your **Publishable** (or **anon public**) key.

### 3. Host the PWA Free (GitHub Pages or Cloudflare Pages)
- **GitHub Pages:** Push the `web/` folder to a GitHub repo and enable **Settings → Pages** (free, no card).
- **Cloudflare Pages:** Drag & drop the `web/` folder in Cloudflare Dashboard → **Workers & Pages → Pages → Direct Upload** (free, no card).

### 4. Connect & Install on Android
1. Open your hosted SoundVault URL in **Chrome on Android**.
2. Tap the **Settings (gear)** icon → paste your **Project URL** and **Publishable/Anon Key** → tap **Save & Connect**.
3. Tap Chrome's **⋮ menu → Add to Home screen → Install**.
4. *(Tip for sleep mode)* On Android, set **Settings → Apps → Chrome → Battery → Unrestricted**.
