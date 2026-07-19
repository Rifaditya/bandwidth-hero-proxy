# Bandwidth Hero Proxy on Vercel

A lightweight, serverless image compression proxy designed to work with the **Bandwidth Hero** or **Bandwidth Guardian** browser extensions to reduce data usage on the fly. 

Built with Node.js, Express, and the high-performance **Sharp** image processing library, specifically optimized to run as a serverless function on Vercel.

---

## Deployment Steps

### Option A: Deploy via GitHub (Recommended)
This is the easiest method and ensures automatic redeployments whenever you update your code.

1. **Create a GitHub Repository**:
   - Go to [GitHub](https://github.com/) and create a new repository (either public or private).
   - Push this directory's files to your new repository:
     ```bash
     git init
     git add .
     git commit -m "Initialize Bandwidth Hero proxy"
     git branch -M main
     git remote add origin <YOUR_GITHUB_REPO_URL>
     git push -u origin main
     ```

2. **Connect to Vercel**:
   - Log in to your [Vercel Dashboard](https://vercel.com).
   - Click **Add New... > Project**.
   - Under "Import Git Repository", find and import the repository you just pushed.
   - Leave the default settings as they are (Vercel automatically detects the Express configuration in `vercel.json`).
   - Click **Deploy**.

---

### Option B: Deploy via Vercel CLI
If you prefer not to use GitHub, you can deploy directly from your local command line:

1. **Install Vercel CLI**:
   ```bash
   npm install -g vercel
   ```
2. **Log In**:
   ```bash
   vercel login
   ```
3. **Deploy**:
   Run the following command in the root of your project directory:
   ```bash
   vercel
   ```
   Follow the prompts in the terminal to deploy. When asked if you want to deploy to production, run:
   ```bash
   vercel --prod
   ```

---

## 🔒 Optional: Secure Your Proxy (Highly Recommended)
To prevent unauthorized users from using your proxy and eating up your Vercel bandwidth limits, you can enable Basic Authentication.

1. Go to your project page in the **Vercel Dashboard**.
2. Navigate to **Settings > Environment Variables**.
3. Add the following two variables:
   - `BHERO_LOGIN`: The username you want to use.
   - `BHERO_PASSWORD`: The password you want to use.
4. Redeploy your project for the changes to take effect.

---

## 🔌 Connecting to Your Browser Extension

### 1. Install the Extension
- **Bandwidth Guardian (Recommended)**: A modern rewrite built for Manifest V3 that works perfectly with serverless proxies. Available on the Chrome Web Store and Firefox Add-ons.
- **Bandwidth Hero**: The original extension.

### 2. Configure Settings
1. Open the extension's settings/options.
2. In the **Data Compression Service** field, paste your Vercel deployment URL:
   - **Without Authentication**:
     `https://<your-project-name>.vercel.app`
   - **With Authentication (if username/password is configured)**:
     `https://<USERNAME>:<PASSWORD>@<your-project-name>.vercel.app`
3. Turn on the extension.
4. Verify it's working by loading a page and checking if the compressed images are loaded from your Vercel URL.
