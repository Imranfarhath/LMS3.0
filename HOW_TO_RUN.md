# How to run this project

## 1. Use the correct folder

**Do not** open or run from `__MACOSX\my_career_point_CHECKING-main` (that folder only has Mac metadata from the ZIP).

**Do** open and run from:

```
my_career_point_CHECKING-main
```

(the folder that contains `package.json`, `src/`, `vite.config.js`).

In Cursor: **File → Open Folder** → choose `my_career_point_CHECKING-main`.

---

## 2. Fix npm login (if you see "Access token expired or revoked")

In a terminal:

```bash
npm logout
npm login
```

Or remove any auth token from your user `.npmrc` so npm uses the public registry without login.

---

## 3. Install dependencies

In the project folder (`my_career_point_CHECKING-main`):

```bash
npm install
```

If that fails, try:

- **pnpm:** `pnpm install` then `pnpm run dev` (install pnpm first: `npm install -g pnpm`)
- **Yarn:** `yarn` then `yarn dev`

---

## 4. Configure Supabase (optional for first run)

Copy `.env.example` to `.env` and set your Supabase URL and anon key. The app will start without them but backend features will need real values.

---

## 5. Start the dev server

```bash
npm run dev
```

Then open the URL shown (usually http://localhost:5173).

---

## Changes made in this project

- **package.json:** Switched from `rolldown-vite` to standard `vite@^6.0.0` and removed `overrides` so `npm install` can complete.
- **package.json:** Set `xlsx` to `^0.20.2` (from the SheetJS CDN URL) for more reliable installs.
- **.env:** Created from `.env.example` so the app has a template; replace with your real Supabase values when you have them.
