import { supabase } from '@/lib/supabase'
import type { Profile } from '@/types/app'

const appUrl = () => window.location.origin

export async function signInWithPassword(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  if (error) throw error
  return data
}

export async function signUpWithPassword(params: { email: string; password: string; fullName: string; redirectPath?: string }) {
  const { data, error } = await supabase.auth.signUp({
    email: params.email.trim(),
    password: params.password,
    options: {
      data: { full_name: params.fullName.trim() },
      emailRedirectTo: `${appUrl()}${params.redirectPath ?? '/'}`,
    },
  })
  if (error) throw error
  // When e-mail confirmation is on and the address already exists, Supabase
  // returns a user with no identities instead of an error.
  if (data.user && data.user.identities && data.user.identities.length === 0) {
    throw new Error('User already registered')
  }
  return data
}

export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function sendPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${appUrl()}/reset-password`,
  })
  if (error) throw error
}

export async function updatePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw error
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (error) throw error
  return data
}

export async function updateProfile(userId: string, patch: { full_name?: string; avatar_url?: string | null }) {
  const { data, error } = await supabase.from('profiles').update(patch).eq('id', userId).select('*').single()
  if (error) throw error
  // keep auth metadata in step so new sessions show the right name
  if (patch.full_name !== undefined) {
    await supabase.auth.updateUser({ data: { full_name: patch.full_name } })
  }
  return data
}
