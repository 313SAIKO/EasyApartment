"use client"

import React, { createContext, useContext, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import axios from "axios"
import { uiError } from "@/lib/ui-error"
import api, { logout as endSession, signIn } from '@/lib/api'

type User = {
  id?: string | number
  name?: string | null
  email?: string | null
  role?: string
  profile?: { fullName?: string | null; avatar?: { url?: string | null } | null } | null
} | null

type AuthContextType = {
  user: User
  setUser: React.Dispatch<React.SetStateAction<User>>
  error: string
  loading: boolean
  login: (email: string, password: string) => Promise<{ ok: boolean; message?: string; role?: string }>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User>(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const loadUser = async () => {
      try {
        // The api client restores the session from the httpOnly refresh cookie.
        const { data } = await api.get('/auth/profile')
        setUser(data?.user ? data.user : data)
      } catch (err) {
        if (!axios.isAxiosError(err) || (err.response?.status !== 401 && err.response?.status !== 403)) setError(uiError(err, "โหลดบัญชีไม่สำเร็จ"))
        setUser(null)
      } finally {
        setLoading(false)
      }
    }

    loadUser()
  }, [])

  const login = async (email: string, password: string) => {
    const result = await signIn(email, password)
    if (!result.user) return { ok: false, message: result.error }
    // Load the full profile with the in-memory token, so the caller can route
    // without a full page load (which would spend a refresh-token rotation).
    try {
      const { data } = await api.get('/auth/profile')
      setUser(data?.user ? data.user : data)
    } catch {
      setUser(result.user)
    }
    setError("")
    setLoading(false)
    return { ok: true, role: result.user.role }
  }

  const logout = async () => {
    try {
      await endSession()
    } catch {
      window.alert('ออกจากระบบบนเครื่องนี้แล้ว แต่ติดต่อเซิร์ฟเวอร์เพื่อยืนยันการออกจากระบบไม่สำเร็จ')
    } finally {
      setUser(null)
      router.push('/login')
    }
  }

  return (
    <AuthContext.Provider value={{ user, setUser, loading, error, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
