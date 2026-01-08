# 🤖 PR Conflict Resolver

AI-powered merge conflict analysis for GitHub Pull Requests using Claude AI.

## ✨ What It Does

PR Conflict Resolver automatically analyzes merge conflicts in your Pull Requests and provides:

- 🔍 **Intelligent Analysis** - Uses Claude AI to understand the nature of conflicts
- ⚡ **Instant Feedback** - Get analysis within seconds of creating a PR
- 💡 **Actionable Insights** - Clear recommendations on how to resolve conflicts
- 🎯 **Auto-Resolution Suggestions** - Identifies conflicts that can be safely auto-resolved

## 🚀 Quick Start

### Option 1: Use the Deployed App (Recommended)

The easiest way to get started is using the live app:

1. **Visit** [https://studious-octo-parakeet-blond.vercel.app/](https://studious-octo-parakeet-blond.vercel.app/)
2. Click **"Sign in with GitHub"**
3. **Install the GitHub App** on your repositories
   - Choose specific repositories or all repositories
   - Works with both personal and organization repos
4. **Done!** The bot will start monitoring your PRs automatically

### Option 2: Run Locally

If you want to run your own instance, see the [For Developers](#-for-developers) section below.

## 🎯 How It Works

Once installed, the bot automatically:

1. **Monitors** your Pull Requests for merge conflicts
2. **Detects** when a PR has conflicts with the base branch
3. **Analyzes** the conflicting files using Claude AI
4. **Posts** a detailed analysis comment on the PR

## 💬 What You'll See

When a PR has conflicts, the bot will comment with:

```markdown
🤖 Merge Conflict Analysis

📋 Conflict Analysis
🟢 File: example.ts - Safe to Auto-resolve
Conflict Type: Simple, non-overlapping change
...

✅ Recommended Resolution
[Detailed recommendations]
```

## 🎯 Features

- **Automatic Detection** - No manual triggers needed
- **Smart Analysis** - Understands code context and intent
- **Multiple File Support** - Analyzes all conflicting files in a PR
- **Real-time Updates** - Re-analyzes when conflicts change
- **Clean History** - Updates the same comment instead of creating duplicates

## 🛠️ For Developers

Want to run your own instance or contribute? Here's how to set it up locally.

### Prerequisites

- Node.js 18+
- pnpm (or npm/yarn)
- GitHub App credentials
- Supabase account
- Anthropic API key (Claude)

### Clone the Repository

```bash
git clone https://github.com/your-username/github-pr-conflict-resolver.git
cd github-pr-conflict-resolver
```

### Environment Variables

Create a `.env.local` file:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# GitHub App
GITHUB_APP_ID=your_app_id
GITHUB_PRIVATE_KEY=your_private_key
GITHUB_WEBHOOK_SECRET=your_webhook_secret
NEXT_PUBLIC_GITHUB_APP_SLUG=your_app_slug

# Claude AI
ANTHROPIC_API_KEY=your_anthropic_api_key

# App URL
NEXT_PUBLIC_APP_URL=https://your-app.vercel.app
```

### Local Development

```bash
# Install dependencies
pnpm install

# Run development server
pnpm dev

# Build for production
pnpm build

# Start production server
pnpm start
```

Open [http://localhost:3000](http://localhost:3000) to see the app.

### Database Setup

1. Create a Supabase project
2. Run the following SQL to create the `installations` table:

```sql
CREATE TABLE installations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  installation_id BIGINT UNIQUE NOT NULL,
  account_login TEXT NOT NULL,
  account_type TEXT NOT NULL,
  repository_selection TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
```

### GitHub App Configuration

1. **Create a GitHub App** at https://github.com/settings/apps/new
2. **Set the following URLs:**
   - Homepage URL: `https://your-app.vercel.app`
   - Callback URL: `https://your-app.vercel.app/api/github/callback`
   - Setup URL: `https://your-app.vercel.app/api/github/callback`
   - Webhook URL: `https://your-app.vercel.app/api/webhook`

3. **Enable the following permissions:**
   - Repository permissions:
     - Pull requests: **Read & write**
     - Contents: **Read-only**
   - Organization permissions: (optional)
     - Members: **Read-only**

4. **Subscribe to events:**
   - Pull request
   - Installation
   - Installation repositories

## 📚 Tech Stack

- **Framework**: Next.js 15 (App Router)
- **Authentication**: Supabase Auth (GitHub OAuth)
- **Database**: Supabase (PostgreSQL)
- **AI**: Anthropic Claude Sonnet 4
- **Deployment**: Vercel
- **UI**: Tailwind CSS + Sonner (toasts)

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📄 License

MIT License - feel free to use this project for your own purposes.

---

Built with ❤️ using Claude AI
