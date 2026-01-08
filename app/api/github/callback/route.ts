import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { Octokit } from '@octokit/rest'
import { createAppAuth } from '@octokit/auth-app'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const installationId = searchParams.get('installation_id')
  const setupAction = searchParams.get('setup_action')
  
  console.log('📥 [CALLBACK] GitHub App installation callback received', {
    installationId,
    setupAction,
    timestamp: new Date().toISOString(),
  });
  
  if (!installationId) {
    console.log('⚠️ [CALLBACK] No installation_id provided, redirecting to home');
    return NextResponse.redirect(new URL('/', request.url))
  }

  // Get authenticated user
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    console.log('⚠️ [CALLBACK] User not authenticated', {
      installationId,
    });
    // Redirect to login if not authenticated
    return NextResponse.redirect(new URL('/?error=not_authenticated', request.url))
  }

  console.log('✅ [CALLBACK] User authenticated', {
    userId: user.id,
    email: user.email,
    installationId,
  });

  // Get installation details from GitHub
  console.log('🔍 [CALLBACK] Fetching installation details from GitHub', {
    installationId: parseInt(installationId),
  });

  const octokit = new Octokit({
    authStrategy: createAppAuth,
    auth: {
      appId: process.env.GITHUB_APP_ID!,
      privateKey: process.env.GITHUB_PRIVATE_KEY!.replace(/\\n/g, '\n'),
      installationId: parseInt(installationId),
    },
  })

  try {
    const { data: installation } = await octokit.apps.getInstallation({
      installation_id: parseInt(installationId),
    })

    console.log('✅ [CALLBACK] Retrieved installation from GitHub', {
      installationId: installation.id,
      accountType: installation.account && 'type' in installation.account ? installation.account.type : 'Organization',
      repositorySelection: installation.repository_selection,
    });

    if (!installation.account) {
      console.error('❌ [CALLBACK] Installation account is null');
      return NextResponse.redirect(new URL('/?error=invalid_installation', request.url))
    }

    // Extract account details (handle both User and Organization types)
    const account = installation.account
    const accountLogin = 'login' in account ? account.login : account.slug
    const accountType = 'type' in account ? account.type : 'Organization'

    console.log('💾 [CALLBACK] Saving installation to database', {
      userId: user.id,
      installationId: parseInt(installationId),
      accountLogin: accountLogin,
      accountType: accountType,
      repositorySelection: installation.repository_selection,
    });

    // Save installation to database
    const { data, error } = await supabase.from('installations').upsert({
      user_id: user.id,
      installation_id: parseInt(installationId),
      account_login: accountLogin,
      account_type: accountType,
      repository_selection: installation.repository_selection,
      created_at: installation.created_at,
      updated_at: new Date().toISOString(),
    })

    if (error) {
      console.error('❌ [CALLBACK] Failed to save installation', {
        error: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
        installationId: parseInt(installationId),
      });
      return NextResponse.redirect(new URL('/?error=db_save_failed', request.url))
    }

    console.log('✅ [CALLBACK] Installation saved successfully', {
      installationId: parseInt(installationId),
      accountLogin: accountLogin,
      data,
    });

    // Redirect to dashboard with installed=true query param
    const { origin } = new URL(request.url)
    const redirectUrl = `${origin}/dashboard?installed=true`
    
    console.log('🔄 [CALLBACK] Redirecting to:', redirectUrl);
    
    return NextResponse.redirect(redirectUrl)
  } catch (error) {
    console.error('Installation callback error:', error)
    return NextResponse.redirect(new URL('/?error=installation_failed', request.url))
  }
}