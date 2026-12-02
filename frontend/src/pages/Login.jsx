import { useState } from 'react'
import { motion } from 'framer-motion'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, LockKeyhole, Sparkles, UserRound } from 'lucide-react'
import toast from 'react-hot-toast'
import { authStore } from '../store/authStore'

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState({})
  const login = authStore((state) => state.login)
  const isLoading = authStore((state) => state.isLoading)
  const navigate = useNavigate()

  const submit = async (event) => {
    event.preventDefault()
    const nextErrors = {}
    if (!username.trim()) nextErrors.username = 'Enter your username.'
    if (!password) nextErrors.password = 'Enter your password.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    try {
      await login(username.trim(), password)
      toast.success('Signed in successfully.')
      navigate('/', { replace: true })
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Unable to sign in.'
      setErrors({ form: message })
      toast.error(message)
    }
  }

  return <main className="auth-page">
    <motion.section className="auth-card" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
      <div className="auth-brand"><div className="brand-mark"><Sparkles size={25} /></div><div><h1>Welcome to DocMind</h1><p>Your documents, ready to answer.</p></div></div>
      <form onSubmit={submit} noValidate>
        <label htmlFor="login-username">Username<div className={`auth-input ${errors.username ? 'invalid' : ''}`}><UserRound size={18} /><input id="login-username" name="username" autoComplete="username" aria-invalid={Boolean(errors.username)} aria-describedby={errors.username ? 'login-username-error' : undefined} value={username} onChange={(event) => { setUsername(event.target.value); setErrors((current) => ({ ...current, username: '', form: '' })) }} /></div>{errors.username && <small className="field-error" id="login-username-error">{errors.username}</small>}</label>
        <label htmlFor="login-password">Password<div className={`auth-input ${errors.password ? 'invalid' : ''}`}><LockKeyhole size={18} /><input id="login-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'login-password-error' : undefined} value={password} onChange={(event) => { setPassword(event.target.value); setErrors((current) => ({ ...current, password: '', form: '' })) }} /><button type="button" className="password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((shown) => !shown)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>{errors.password && <small className="field-error" id="login-password-error">{errors.password}</small>}</label>
        {errors.form && <p className="form-error" role="alert">{errors.form}</p>}
        <button className="auth-submit" disabled={isLoading}>{isLoading ? <><i className="button-spinner" /> Signing in…</> : 'Sign in'}</button>
      </form>
      <p className="auth-switch">New to DocMind? <Link to="/register">Create an account</Link></p>
    </motion.section>
  </main>
}
