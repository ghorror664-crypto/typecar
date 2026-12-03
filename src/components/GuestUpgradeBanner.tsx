import { useState } from 'react'
import { X } from 'lucide-react'
import { AuthError } from './AuthError'
import { useAuth } from '../context/useAuth'
import { authErrorMessage, upgradeGuest, verifyGuestUpgradeOtp } from '../services/authService'

const dismissedKey = 'typerace_guest_banner_dismissed'

export function GuestUpgradeBanner() {
  const { isGuest, refreshProfile } = useAuth()
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(dismissedKey) === 'true')
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [verificationSent, setVerificationSent] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  if (!isGuest || dismissed) return null

  const sendCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    setError('')
    setNotice('')
    setPending(true)
    try {
      await upgradeGuest(email)
      setVerificationSent(true)
      setNotice(`Enter the verification code sent to ${email.trim()}.`)
    } catch (reason) {
      setError(authErrorMessage(reason, 'The verification code could not be sent. Please try again.'))
    } finally {
      setPending(false)
    }
  }

  const verifyCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    setError('')
    setNotice('')
    setPending(true)
    try {
      await verifyGuestUpgradeOtp(email, code)
      await refreshProfile()
      setNotice('Your account is now saved. Your progress is secure.')
    } catch (reason) {
      setError(authErrorMessage(reason, 'That code could not be verified. Check it and try again.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <aside className="guest-upgrade-banner" aria-label="Guest account">
      <div className="guest-banner-copy">
        <strong>Playing as guest.</strong> Save your progress
      </div>
      <button className="button button-primary guest-upgrade-trigger" type="button" onClick={() => { setOpen((value) => !value); setError('') }}>
        {open ? 'Cancel' : 'Save progress'}
      </button>
      <button
        className="guest-banner-dismiss"
        type="button"
        onClick={() => {
          localStorage.setItem(dismissedKey, 'true')
          setDismissed(true)
        }}
        aria-label="Dismiss guest reminder"
        title="Dismiss"
      >
        <X size={15} />
      </button>
      {open && (
        <form className="guest-upgrade-form" onSubmit={verificationSent ? verifyCode : sendCode}>
          <label className="auth-field">
            <span>{verificationSent ? 'Email verification code' : 'Email address'}</span>
            {verificationSent ? (
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                pattern="[0-9]{6}"
                maxLength={6}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            ) : (
              <input
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            )}
          </label>
          {error && <AuthError message={error} />}
          {notice && <p className="auth-success" role="status">{notice}</p>}
          <button className="button button-primary" type="submit" disabled={pending || (verificationSent && code.length !== 6)}>
            {pending ? 'Please wait…' : verificationSent ? 'Verify and save progress' : 'Send verification code'}
          </button>
          {verificationSent && (
            <button type="button" className="auth-text-button" onClick={() => { setVerificationSent(false); setCode(''); setNotice('') }} disabled={pending}>
              Change email
            </button>
          )}
        </form>
      )}
    </aside>
  )
}
