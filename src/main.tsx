import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { router } from '@/app/router'
import { ConfigErrorPage } from '@/app/ConfigErrorPage'
import { ToastProvider } from '@/components/ui'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { env } from '@/lib/env'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {env.isConfigured ? (
      <ToastProvider>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </ToastProvider>
    ) : (
      <ConfigErrorPage />
    )}
  </StrictMode>,
)
