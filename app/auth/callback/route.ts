import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/'

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    
    if (!error) {
      const forwardedHost = request.headers.get('x-forwarded-host')
      const isLocalEnv = process.env.NODE_ENV === 'development'
      
      // Add success parameter for toast notification
      const redirectUrl = new URL(next, origin)
      redirectUrl.searchParams.set('signed_in', 'true')
      
      if (isLocalEnv) {
        return NextResponse.redirect(redirectUrl.toString())
      } else if (forwardedHost) {
        return NextResponse.redirect(`https://${forwardedHost}${redirectUrl.pathname}${redirectUrl.search}`)
      } else {
        return NextResponse.redirect(redirectUrl.toString())
      }
    }
  }

  // Return to origin if exchange failed
  return NextResponse.redirect(`${origin}/auth/auth-code-error`)
}