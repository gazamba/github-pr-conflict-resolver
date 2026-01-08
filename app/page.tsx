import { LoginButton } from '@/components/login-button'
import { ToastHandler } from '@/components/toast-handler'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export default async function Home() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // If user is logged in, redirect to dashboard
  if (user) {
    redirect('/dashboard')
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-gray-900 via-gray-800 to-gray-900">
      <ToastHandler />
      <div className="max-w-4xl mx-auto p-8 py-16">
        <div className="text-center mb-16">
          <h1 className="text-5xl font-bold mb-4 bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
            PR Conflict Resolver
          </h1>
          <p className="text-xl text-gray-300 mb-8">
            AI-powered merge conflict analysis for GitHub Pull Requests
          </p>

          <div className="flex justify-center mb-4">
            <LoginButton />
          </div>
          <p className="text-sm text-gray-400">
            Sign in to install the bot on your repositories
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mb-12">
          <FeatureCard 
            icon="🤖"
            title="Intelligent Analysis"
            description="Uses Claude AI to understand and analyze merge conflicts"
          />
          <FeatureCard 
            icon="⚡"
            title="Instant Feedback"
            description="Get conflict analysis within seconds of pushing code"
          />
          <FeatureCard 
            icon="💡"
            title="Actionable Insights"
            description="Receive clear suggestions on how to resolve conflicts"
          />
        </div>

        <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-lg shadow-xl p-8">
          <h2 className="text-3xl font-bold mb-6 text-gray-100">How It Works</h2>
          <ol className="space-y-4">
            {[
              "Sign in with your GitHub account",
              "Install the bot on your repositories",
              "Create a Pull Request with merge conflicts",
              "Get instant AI-powered conflict analysis",
              "Resolve conflicts with confidence"
            ].map((step, i) => (
              <li key={i} className="flex items-start">
                <span className="flex-shrink-0 w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center font-bold mr-4">
                  {i + 1}
                </span>
                <span className="text-gray-300 pt-1">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </main>
  )
}

function FeatureCard({ icon, title, description }: { icon: string; title: string; description: string }) {
  return (
    <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-lg p-6 shadow-xl hover:bg-gray-800/70 transition-all">
      <div className="text-4xl mb-3">{icon}</div>
      <h3 className="text-xl font-semibold mb-2 text-gray-100">{title}</h3>
      <p className="text-gray-400">{description}</p>
    </div>
  )
}