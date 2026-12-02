import { useState } from 'react'
import { motion } from 'framer-motion'
import { Link, useNavigate } from 'react-router-dom'
import { AtSign, Eye, EyeOff, LockKeyhole, Sparkles, UserRound } from 'lucide-react'
import toast from 'react-hot-toast'
import { authStore } from '../store/authStore'

export default function Register() {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [errors, setErrors] = useState({})
  const register = authStore((state) => state.register)
  const isLoading = authStore((state) => state.isLoading)
  const navigate = useNavigate()

  const submit = async (event) => {
    event.preventDefault()
    const nextErrors = {}
    if (username.trim().length < 3) nextErrors.username = 'Use at least 3 characters.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.email = 'Enter a valid email address.'
    if (password.length < 8) nextErrors.password = 'Use at least 8 characters.'
    if (password !== confirmPassword) nextErrors.confirmPassword = 'Passwords do not match.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    try {
      await register(username.trim(), email.trim(), password)
      toast.success('Account created. Sign in to continue.')
      navigate('/login', { replace: true })
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Unable to create account.'
      setErrors({ form: message })
      toast.error(message)
    }
  }

  const clearError = (field) => setErrors((current) => ({ ...current, [field]: '', form: '' }))
  const passwordInput = (id, name, value, setValue, visible, setVisible, error) => <div className={`auth-input ${error ? 'invalid' : ''}`}><LockKeyhole size={18} /><input id={id} name={name} type={visible ? 'text' : 'password'} autoComplete="new-password" aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} value={value} onChange={(event) => { setValue(event.target.value); clearError(name) }} /><button type="button" className="password-toggle" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible((shown) => !shown)}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>

  return <main className="auth-page">
    <motion.section className="auth-card" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
      <div className="auth-brand"><div className="brand-mark"><Sparkles size={25} /></div><div><h1>Create your account</h1><p>Bring your documents into focus.</p></div></div>
      <form onSubmit={submit} noValidate>
        <label htmlFor="register-username">Username<div className={`auth-input ${errors.username ? 'invalid' : ''}`}><UserRound size={18} /><input id="register-username" name="username" autoComplete="username" aria-invalid={Boolean(errors.username)} aria-describedby={errors.username ? 'register-username-error' : undefined} value={username} onChange={(event) => { setUsername(event.target.value); clearError('username') }} /></div>{errors.username && <small className="field-error" id="register-username-error">{errors.username}</small>}</label>
        <label htmlFor="register-email">Email<div className={`auth-input ${errors.email ? 'invalid' : ''}`}><AtSign size={18} /><input id="register-email" name="email" type="email" autoComplete="email" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'register-email-error' : undefined} value={email} onChange={(event) => { setEmail(event.target.value); clearError('email') }} /></div>{errors.email && <small className="field-error" id="register-email-error">{errors.email}</small>}</label>
        <label htmlFor="register-password">Password{passwordInput('register-password', 'password', password, setPassword, showPassword, setShowPassword, errors.password)}{errors.password && <small className="field-error" id="register-password-error">{errors.password}</small>}</label>
        <label htmlFor="register-confirm-password">Confirm password{passwordInput('register-confirm-password', 'confirmPassword', confirmPassword, setConfirmPassword, showConfirmPassword, setShowConfirmPassword, errors.confirmPassword)}{errors.confirmPassword && <small className="field-error" id="register-confirm-password-error">{errors.confirmPassword}</small>}</label>
        {errors.form && <p className="form-error" role="alert">{errors.form}</p>}
        <button className="auth-submit" disabled={isLoading}>{isLoading ? <><i className="button-spinner" /> Creating account…</> : 'Create account'}</button>
      </form>
      <p className="auth-switch">Already registered? <Link to="/login">Sign in</Link></p>
    </motion.section>
  </main>
}
