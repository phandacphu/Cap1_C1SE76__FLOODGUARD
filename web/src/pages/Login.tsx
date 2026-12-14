import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Icon } from '../components/ui/Icon'
import {
  AuthError,
  FORBIDDEN_MESSAGE,
  homePathForRole,
  isWebRole,
  loginRequest,
} from '../api/authApi'
import mapArt from '../assets/danang.png'
import logo from '../assets/floodguard-logo.webp'

import './login.css'

const REMEMBER_KEY = 'fg_login_identifier'
function rememberedIdentifier() {
  try {
    return localStorage.getItem(REMEMBER_KEY) ?? ''
  } catch {
    return ''
  }
}

const ICON = {
  fill: 'none',
  viewBox: '0 0 24 24',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

const FEATURES = [
  { icon: 'flood', color: 'text-water', title: 'Cảnh báo ngập lụt', description: 'Theo dõi bản tin và bản đồ vùng ngập.' },
  { icon: 'sos', color: 'text-sos', title: 'Theo dõi SOS', description: 'Xem yêu cầu khẩn cấp và trạng thái xử lý.' },
  { icon: 'shield', color: 'text-safe', title: 'Điểm an toàn', description: 'Tra cứu các điểm tránh trú an toàn.' },
] as const

export function Login() {
  const { user, isAuthenticated, login } = useAuth()
  const navigate = useNavigate()

  const [identifier, setIdentifier] = useState(rememberedIdentifier)
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(Boolean(identifier))
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [slow, setSlow] = useState(false)
  const [error, setError] = useState('')

  if (isAuthenticated && user) return <Navigate to={homePathForRole(user.role)} replace />

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (loading) return
    setError('')

    if (!identifier.trim() || !password) {
      setError('Vui lòng nhập email hoặc số điện thoại và mật khẩu')
      return
    }

    setLoading(true)

    const slowTimer = window.setTimeout(() => setSlow(true), 6000)
    try {
      const result = await loginRequest(identifier.trim(), password)

      if (!isWebRole(result.user.role)) {
        setError(FORBIDDEN_MESSAGE)
        return
      }

      try {
        if (remember) localStorage.setItem(REMEMBER_KEY, identifier.trim())
        else localStorage.removeItem(REMEMBER_KEY)
      } catch {
        // Storage may be unavailable in private browsing.
      }
      login(result.token, result.user)
      navigate(homePathForRole(result.user.role), { replace: true })
    } catch (err) {
      setError(err instanceof AuthError ? err.message : 'Đã xảy ra lỗi. Vui lòng thử lại.')
    } finally {
      window.clearTimeout(slowTimer)
      setSlow(false)
      setLoading(false)
    }
  }

  return (
    <main className="fg-login grid min-h-dvh content-center bg-bg text-text lg:grid-cols-2 lg:content-stretch">
      <section className="fg-map relative flex min-w-0 items-center justify-center overflow-hidden px-4 pt-8 sm:px-6 lg:px-10 lg:py-12 xl:px-14">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <svg width="0" height="0" className="absolute" focusable="false">
            <filter id="fg-detail" colorInterpolationFilters="sRGB">
              <feConvolveMatrix order="3" kernelMatrix="0 -0.18 0 -0.18 1.72 -0.18 0 -0.18 0" divisor="1" preserveAlpha="true" />
            </filter>
          </svg>
          <div className="fg-terrain">
            <img src={mapArt} alt="" />
          </div>
          <div className="absolute inset-0 fg-shade" />
        </div>

        <div className="relative w-full max-w-[720px]">
          <header className="flex flex-col items-center gap-3 text-center lg:flex-row lg:gap-4 lg:text-left">
            <img src={logo} alt="" className="size-14 shrink-0 rounded-xl object-contain sm:size-16 xl:size-20" />
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-wide sm:text-3xl xl:text-[clamp(36px,2.4vw,46px)]">FLOOD<span className="text-water">GUARD</span></h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-200 xl:text-[clamp(15px,1vw,18px)]">Quản lý cảnh báo ngập lụt, theo dõi SOS và hỗ trợ cứu hộ.</p>
            </div>
          </header>
          <ul className="hidden grid-cols-3 gap-3 lg:grid" aria-label="Chức năng FLOODGUARD">
            {FEATURES.map(({ icon, color, title, description }) => (
              <li key={icon} className="min-w-0 space-y-2 rounded-xl border border-slate-600/70 bg-card/95 p-3 xl:p-4">
                <Icon name={icon} aria-hidden="true" className={`size-7 ${color}`} />
                <h2 className="text-sm font-semibold">{title}</h2>
                <p className="text-xs leading-relaxed text-slate-300 xl:text-sm">{description}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="fg-auth flex min-w-0 items-center justify-center px-4 pb-8 pt-6 sm:px-6 lg:border-l lg:border-border lg:bg-[#080f1e] lg:px-10 lg:py-12">
        <form
          onSubmit={handleSubmit}
          className="w-full min-w-0 max-w-[540px] space-y-5 rounded-2xl border border-slate-700 bg-card p-4 shadow-xl sm:p-8"
          noValidate
          aria-labelledby="login-title"
        >
          <header>
            <h2 id="login-title" className="text-xl font-bold sm:text-3xl">Đăng nhập hệ thống</h2>
            <p className="mt-1 text-sm sm:text-base text-slate-300">Dành cho quản trị viên và nhân viên cứu hộ</p>
          </header>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-3 rounded-lg bg-sos/15 px-4 py-3 text-sm text-sos"
            >
              <svg {...ICON} className="h-5 w-5 shrink-0">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8v4m0 4h.01" />
              </svg>
              <span className="min-w-0 flex-1 break-words">{error}</span>
              <button
                type="button"
                onClick={() => setError('')}
                aria-label="Đóng thông báo"
                className="shrink-0 opacity-70 hover:opacity-100"
              >
                <svg {...ICON} className="h-4 w-4">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
          )}

          <label className="block space-y-2">
            <span className="text-sm font-medium">Email hoặc số điện thoại</span>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-text">
                <svg {...ICON} className="h-5 w-5">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="M3 7l9 6 9-6" />
                </svg>
              </div>
              <input
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Email hoặc số điện thoại"
                className="w-full rounded-lg bg-bg py-3.5 pl-11 pr-3 text-base outline-none ring-1 ring-slate-700 placeholder:text-slate-400 transition focus:ring-water"
              />
            </div>
          </label>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <label htmlFor="password" className="text-sm font-medium">
                Mật khẩu
              </label>
            </div>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-text">
                <svg {...ICON} className="h-5 w-5">
                  <rect x="5" y="11" width="14" height="10" rx="2" />
                  <path d="M8 11V8a4 4 0 018 0v3" />
                </svg>
              </div>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-lg bg-bg py-3.5 pl-11 pr-11 text-base outline-none ring-1 ring-slate-700 placeholder:text-slate-400 transition focus:ring-water"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                className="absolute inset-y-0 right-3 flex items-center text-text/80 hover:text-text"
              >
                {showPassword ? (
                  <svg {...ICON} className="h-5 w-5">
                    <path d="M3 3l18 18" />
                    <path d="M10.6 6.1A9.8 9.8 0 0112 6c4.5 0 8.3 2.9 9.5 6a10 10 0 01-2.7 3.9M6.6 6.6A10 10 0 002.5 12c1.2 3.1 5 6 9.5 6 1.5 0 2.9-.3 4.1-.9" />
                    <path d="M9.9 9.9a3 3 0 004.2 4.2" />
                  </svg>
                ) : (
                  <svg {...ICON} className="h-5 w-5">
                    <path d="M2.5 12C3.8 8.4 7.5 6 12 6s8.2 2.4 9.5 6c-1.3 3.6-5 6-9.5 6s-8.2-2.4-9.5-6z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-3 text-sm text-slate-300 transition-colors hover:text-text">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => {
                setRemember(e.target.checked)
                if (!e.target.checked) {
                  try { localStorage.removeItem(REMEMBER_KEY) } catch { return }
                }
              }}
              className="peer sr-only"
            />
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-bg ring-1 ring-slate-400 transition peer-checked:bg-water peer-checked:ring-water peer-focus-visible:ring-2 peer-focus-visible:ring-water">
              <svg {...ICON} strokeWidth={3} className={`h-3.5 w-3.5 text-bg ${remember ? 'opacity-100' : 'opacity-0'}`}>
                <path d="M5 12l5 5 9-10" />
              </svg>
            </span>
            Ghi nhớ email hoặc số điện thoại
          </label>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-safe py-4 font-bold tracking-wide text-bg shadow-[0_8px_24px_rgba(74,222,128,0.14)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              'Đang đăng nhập…'
            ) : (
              <>
                <svg {...ICON} className="h-5 w-5">
                  <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z" />
                  <path d="M9 12l2 2 4-4" />
                </svg>
                Đăng nhập
              </>
            )}
          </button>

          {loading && slow && (
            <p role="status" className="text-center text-xs text-muted">
              Đăng nhập đang mất nhiều thời gian hơn dự kiến. Vui lòng chờ…
            </p>
          )}
        </form>
      </section>
    </main>
  )
}
