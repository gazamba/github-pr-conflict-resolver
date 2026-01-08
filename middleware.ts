import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

export async function middleware(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - api/webhook (GitHub webhook - no auth needed)
     * - api/github (GitHub App callback - no auth needed)
     */
    '/((?!_next/static|_next/image|favicon.ico|api/webhook|api/github|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}