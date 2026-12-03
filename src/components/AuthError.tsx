export function AuthError({ message }: { message: string }) {
  if (!message) return null
  return <p className="auth-error" role="alert">{message}</p>
}
