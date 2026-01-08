'use client'

import { createClient } from '@/lib/supabase/client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import type { User } from '@supabase/supabase-js'

export function UserInfo() {
  const [user, setUser] = useState<User | null>(null)
  const supabase = createClient()
  const router = useRouter()

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    toast.success('Signed out successfully')
    router.push('/')
  }

  if (!user) {
    return null
  }

  return (
    <div className="flex items-center gap-4">
      <div className="flex items-center gap-2">
        <img 
          src={user.user_metadata.avatar_url} 
          alt={user.user_metadata.user_name}
          className="w-8 h-8 rounded-full ring-2 ring-gray-700"
        />
        <span className="text-sm font-medium text-gray-200">
          {user.user_metadata.user_name}
        </span>
      </div>
      <button
        onClick={handleLogout}
        className="text-sm text-gray-400 hover:text-gray-200 transition-colors cursor-pointer"
      >
        Sign out
      </button>
    </div>
  )
}