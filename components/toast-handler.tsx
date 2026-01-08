'use client'

import { useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'

function ToastHandlerContent() {
  const searchParams = useSearchParams()
  const router = useRouter()

  useEffect(() => {
    const signedIn = searchParams.get('signed_in')
    const installed = searchParams.get('installed')

    console.log('ToastHandler - checking params:', { signedIn, installed })

    if (signedIn === 'true') {
      toast.success('Welcome! Signed in successfully')
      
      // Remove the query parameter
      const url = new URL(window.location.href)
      url.searchParams.delete('signed_in')
      router.replace(url.pathname + url.search, { scroll: false })
    }

    if (installed === 'true') {
      toast.success('GitHub App installed successfully! 🎉')
      
      // Remove the query parameter
      const url = new URL(window.location.href)
      url.searchParams.delete('installed')
      router.replace(url.pathname + url.search, { scroll: false })
    }
  }, [searchParams, router])

  return null
}

export function ToastHandler() {
  return (
    <Suspense fallback={null}>
      <ToastHandlerContent />
    </Suspense>
  )
}

