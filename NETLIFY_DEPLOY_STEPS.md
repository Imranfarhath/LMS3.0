# Step-by-Step: Deploy to Netlify

## Prerequisites

- A **GitHub** account
- Your **Supabase** URL and anon key (from Supabase Dashboard → Settings → API)
- This project already has `netlify.toml` configured (build command + publish directory)

---

## Step 1: Push your project to GitHub

1. Open a terminal in your project folder.
2. If the folder is **not** a Git repo yet:
   ```bash
   git init
   git add .
   git commit -m "Initial commit - Career Point LMS"
   ```
3. On GitHub: go to [github.com/new](https://github.com/new), create a new repository (e.g. `my-career-point-lms`). **Do not** add a README or .gitignore.
4. Link and push (replace `YOUR_USERNAME` and `REPO_NAME` with your GitHub username and repo name):
   ```bash
   git remote add origin https://github.com/YOUR_USERNAME/REPO_NAME.git
   git branch -M main
   git push -u origin main
   ```
5. If the folder **is** already a Git repo and connected to GitHub, just make sure the latest code (including `netlify.toml`) is pushed:
   ```bash
   git add .
   git commit -m "Add Netlify config"
   git push
   ```

---

## Step 2: Sign in to Netlify

1. Go to **[https://www.netlify.com](https://www.netlify.com)**.
2. Click **Sign up** or **Log in**.
3. Choose **Sign up with GitHub** (or log in with GitHub).
4. Authorize Netlify to access your GitHub account when asked.

---

## Step 3: Create a new site from Git

1. From the Netlify dashboard, click **Add new site** → **Import an existing project**.
2. Click **Deploy with GitHub**.
3. If asked, authorize Netlify to access your GitHub repositories (or choose “Configure Netlify on GitHub” and select the repo).
4. In the list of repositories, find your project (e.g. `my-career-point-lms`) and click **Import** or **Select**.

---

## Step 4: Configure build settings

Netlify will read `netlify.toml` from your repo. You should see something like:

- **Build command:** `npm run build`
- **Publish directory:** `dist`

If those are already filled from `netlify.toml`, leave them as is. If any field is empty, set:

- **Build command:** `npm run build`
- **Publish directory:** `dist`

Leave **Branch to deploy** as `main` (or your default branch) unless you use another branch.

---

## Step 5: Add environment variables

1. Before clicking **Deploy**, open **Site configuration** or **Options** and find **Environment variables** (or **Add environment variables** / **New variable**).
2. Add these two variables (get the values from your `.env` or Supabase Dashboard → Settings → API):

   | Key                     | Value                          |
   |-------------------------|---------------------------------|
   | `VITE_SUPABASE_URL`     | Your Supabase project URL       |
   | `VITE_SUPABASE_ANON_KEY`| Your Supabase anon (public) key |

3. Save the variables.
4. Click **Deploy site** (or **Deploy [your-site]**).

---

## Step 6: Wait for the build

1. You’ll be taken to the **Deploys** (or **Production**) tab.
2. Wait until the deploy status is **Published** (green). The first build may take 1–3 minutes.
3. If the build fails, click the deploy and read the **Build log** to see the error.

---

## Step 7: Open your live site

1. At the top of the site dashboard you’ll see a link like **https://random-name-12345.netlify.app**.
2. Click it to open your deployed app.
3. Test login and main features. If login or API calls fail, go to Step 8.

---

## Step 8: Update Supabase (if needed)

1. In **Supabase Dashboard** go to **Settings** → **API** (or **URL Configuration**).
2. Find **Allowed redirect URLs** or **Site URL** / allowed origins.
3. Add your Netlify URL, e.g. `https://random-name-12345.netlify.app`.
4. Save. Try logging in again.

---

## Step 9: (Optional) Custom domain

1. In Netlify: **Site configuration** → **Domain management**.
2. Click **Add custom domain** and follow the steps (e.g. add the DNS records your registrar asks for).

---

## Summary checklist

- [ ] Code pushed to GitHub (including `netlify.toml`)
- [ ] Netlify account connected to GitHub
- [ ] New site created from your GitHub repo
- [ ] Build command: `npm run build`, Publish directory: `dist`
- [ ] `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set in Netlify
- [ ] Deploy finished and status is **Published**
- [ ] Supabase allowed origins updated with your Netlify URL (if you use auth/API)

After this, every push to `main` will trigger a new deploy automatically.
