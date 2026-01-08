export interface Installation {
    id: string
    user_id: string
    installation_id: number
    account_login: string
    account_type: string
    repository_selection: string
    created_at: string
    updated_at: string
  }
  
  export interface InstallationWithRepos extends Installation {
    repositories: GitHubRepository[]
  }
  
  export interface GitHubRepository {
    id: number
    name: string
    full_name: string
    html_url: string
    private: boolean
  }