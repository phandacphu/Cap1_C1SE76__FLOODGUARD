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
import logo from '../assets/floodguard-logo.webp'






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
  { icon: 'shield', color: 'text-safe', title: 'Điểm an toàn', description: 'Tra cứu địa điểm hỗ trợ người dân và lực lượng cứu hộ.' },
] as const

export function Login() {
  const { user, isAuthenticated, login } = useAuth()
  const navigate = useNavigate()


  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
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
    <main className="grid min-h-dvh content-center bg-bg text-text lg:grid-cols-2 lg:content-stretch">
      <section className="relative flex min-w-0 items-center justify-center overflow-hidden px-4 pt-8 sm:px-6 lg:px-10 lg:py-12 xl:px-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden bg-[radial-gradient(ellipse_at_20%_25%,color-mix(in_srgb,var(--color-water)_12%,transparent),transparent_62%),radial-gradient(ellipse_at_80%_90%,color-mix(in_srgb,var(--color-safe)_8%,transparent),transparent_58%)] lg:block"
        />
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
          viewBox="0 0 600 800"
          preserveAspectRatio="none"
          fill="none"
        >
          <path d="M215 0C190 120 230 260 245 380S230 640 250 800" stroke="#22d3ee" strokeOpacity=".35" strokeWidth="2" />
          <path d="M210 0C185 120 225 260 240 380S225 640 245 800" stroke="#22d3ee" strokeOpacity=".12" strokeWidth="8" />
          <path d="M240 260C330 300 420 330 600 420" stroke="#4ade80" strokeOpacity=".4" strokeWidth="1" strokeDasharray="4 5" />
        </svg>

        <div className="relative w-full max-w-xl space-y-7">
          <header className="flex flex-col items-center gap-3 text-center lg:flex-row lg:gap-4 lg:text-left">
            <img src={logo} alt="" className="size-14 shrink-0 rounded-xl object-contain sm:size-16" />
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-wide sm:text-3xl xl:text-4xl">FLOOD<span className="text-water">GUARD</span></h1>
              <p className="mt-2 text-sm leading-relaxed text-muted">Quản lý cảnh báo ngập lụt, theo dõi SOS và hỗ trợ cứu hộ.</p>
            </div>
          </header>
          <ul className="hidden grid-cols-3 gap-3 lg:grid" aria-label="Chức năng FLOODGUARD">
            {FEATURES.map(({ icon, color, title, description }) => (
              <li key={icon} className="min-w-0 space-y-2 rounded-xl border border-border bg-card p-3 xl:p-4">
                <Icon name={icon} aria-hidden="true" className={`size-6 ${color}`} />
                <h2 className="text-sm font-semibold">{title}</h2>
                <p className="text-xs leading-relaxed text-muted">{description}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="flex min-w-0 items-center justify-center px-4 pb-8 pt-6 sm:px-6 lg:border-l lg:border-border lg:bg-card/40 lg:px-10 lg:py-12">
        <form
          onSubmit={handleSubmit}
          className="w-full min-w-0 max-w-md space-y-5 rounded-2xl border border-border bg-card p-4 shadow-xl sm:p-8"
          noValidate
          aria-labelledby="login-title"
        >
          <h2 id="login-title" className="text-xl font-bold sm:text-2xl">Đăng nhập</h2>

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
                className="w-full rounded-lg bg-bg py-3.5 pl-11 pr-3 text-base outline-none ring-1 ring-transparent transition focus:ring-water"
              />
            </div>
          </label>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <label htmlFor="password" className="text-sm font-medium">
                Mật khẩu
              </label>
              <a href="#" className="text-sm text-water underline-offset-2 hover:underline">
                Quên mật khẩu?
              </a>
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
                className="w-full rounded-lg bg-bg py-3.5 pl-11 pr-11 text-base outline-none ring-1 ring-transparent transition focus:ring-water"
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

          <label className="flex cursor-pointer items-center gap-3 text-sm text-muted transition-colors hover:text-text">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="peer sr-only"
            />
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-bg ring-1 ring-border transition peer-checked:bg-water peer-checked:ring-water peer-focus-visible:ring-2 peer-focus-visible:ring-water">
              <svg {...ICON} strokeWidth={3} className={`h-3.5 w-3.5 text-bg ${remember ? 'opacity-100' : 'opacity-0'}`}>
                <path d="M5 12l5 5 9-10" />
              </svg>
            </span>
            Ghi nhớ phiên làm việc trên thiết bị này
          </label>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-safe py-4 font-bold tracking-wide text-bg shadow-[0_8px_24px_rgba(74,222,128,0.25)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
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
