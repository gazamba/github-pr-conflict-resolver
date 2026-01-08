import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { UserInfo } from '@/components/user-info'
import { ToastHandler } from '@/components/toast-handler'
import { Octokit } from '@octokit/rest'
import { createAppAuth } from '@octokit/auth-app'
import type { InstallationWithRepos, Installation, GitHubRepository } from '@/types/database.types'

async function getInstallationsWithRepos(userId: string): Promise<InstallationWithRepos[]> {
  const supabase = await createClient()
  
  // Get user's installations
  const { data: installations, error } = await supabase
    .from('installations')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error || !installations) {
    console.error('Error fetching installations:', error)
    return []
  }

  // Get repos for each installation
  const installationsWithRepos = await Promise.all(
    installations.map(async (installation): Promise<InstallationWithRepos> => {
      try {
        const octokit = new Octokit({
          authStrategy: createAppAuth,
          auth: {
            appId: process.env.GITHUB_APP_ID!,
            privateKey: process.env.GITHUB_PRIVATE_KEY!.replace(/\\n/g, '\n'),
            installationId: installation.installation_id,
          },
        })

        const { data } = await octokit.apps.listReposAccessibleToInstallation()
        
        const repositories: GitHubRepository[] = (data.repositories || []).map(repo => ({
          id: repo.id,
          name: repo.name,
          full_name: repo.full_name,
          html_url: repo.html_url,
          private: repo.private,
        }))
        
        return {
          ...installation,
          repositories,
        } as InstallationWithRepos
      } catch (error) {
        console.error(`Error fetching repos for installation ${installation.installation_id}:`, error)
        return {
          ...installation,
          repositories: [],
        } as InstallationWithRepos
      }
    })
  )

  return installationsWithRepos
}

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user }, error: userError } = await supabase.auth.getUser()

  if (userError || !user) {
    redirect('/')
  }

  const installations = await getInstallationsWithRepos(user.id)

  return (
    <div className="min-h-screen bg-gray-900">
      <ToastHandler />
      {/* Navigation */}
      <nav className="bg-gray-800 border-b border-gray-700 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <h1 className="text-xl font-bold text-gray-100">PR Conflict Resolver</h1>
            <UserInfo />
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold mb-2 text-gray-100">Your Installations</h2>
          <p className="text-gray-400">
            Manage your GitHub App installations and view monitored repositories
          </p>
        </div>

        {installations.length > 0 ? (
          <div className="space-y-6">
            {installations.map((installation) => (
              <div key={installation.id} className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-lg shadow-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-gray-700 rounded-full flex items-center justify-center">
                      <span className="text-2xl">
                        {installation.account_type === 'Organization' ? '🏢' : '👤'}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold text-gray-100">
                        {installation.account_login}
                      </h3>
                      <p className="text-sm text-gray-400">
                        {installation.account_type} • Installed {new Date(installation.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <a
                    href={`https://github.com/settings/installations/${installation.installation_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-blue-400 hover:text-blue-300 cursor-pointer"
                  >
                    Configure →
                  </a>
                </div>

                <div className="border-t border-gray-700 pt-4">
                  <h4 className="font-medium mb-3 text-gray-200">
                    Monitored Repositories ({installation.repositories.length})
                  </h4>
                  {installation.repositories.length > 0 ? (
                    <ul className="space-y-2">
                      {installation.repositories.slice(0, 5).map((repo: GitHubRepository) => (
                        <li key={repo.id} className="flex items-center gap-2 text-sm">
                          <svg className="w-4 h-4 text-gray-500" fill="currentColor" viewBox="0 0 16 16">
                            <path d="M2 2.5A2.5 2.5 0 014.5 0h8.75a.75.75 0 01.75.75v12.5a.75.75 0 01-.75.75h-2.5a.75.75 0 110-1.5h1.75v-2h-8a1 1 0 00-.714 1.7.75.75 0 01-1.072 1.05A2.495 2.495 0 012 11.5v-9zm10.5-1V9h-8c-.356 0-.694.074-1 .208V2.5a1 1 0 011-1h8zM5 12.25v3.25a.25.25 0 00.4.2l1.45-1.087a.25.25 0 01.3 0L8.6 15.7a.25.25 0 00.4-.2v-3.25a.25.25 0 00-.25-.25h-3.5a.25.25 0 00-.25.25z"/>
                          </svg>
                          <a 
                            href={repo.html_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-400 hover:text-blue-300 hover:underline cursor-pointer"
                          >
                            {repo.full_name}
                          </a>
                        </li>
                      ))}
                      {installation.repositories.length > 5 && (
                        <li className="text-sm text-gray-500">
                          ... and {installation.repositories.length - 5} more
                        </li>
                      )}
                    </ul>
                  ) : (
                    <p className="text-sm text-gray-500">No repositories selected</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-lg shadow-xl p-12 text-center">
            <div className="text-6xl mb-4">🤖</div>
            <h3 className="text-2xl font-semibold mb-2 text-gray-100">No Installations Yet</h3>
            <p className="text-gray-400 mb-6">
              Install the GitHub App to start monitoring your Pull Requests
            </p>
            <a
              href={`https://github.com/apps/${process.env.NEXT_PUBLIC_GITHUB_APP_SLUG}/installations/new`}
              className="inline-block px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors cursor-pointer"
            >
              Install GitHub App
            </a>
          </div>
        )}
      </main>
    </div>
  )
}