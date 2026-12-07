import type { InputHTMLAttributes } from 'react'
import './Input.css'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
}

function Input({
  label,
  error,
  id,
  className = '',
  ...props
}: InputProps) {
  const inputId = id ?? props.name

  const classes = [
    'input',
    error ? 'input-error' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="input-field">
      {label && (
        <label htmlFor={inputId}>
          {label}
        </label>
      )}

      <input
        id={inputId}
        className={classes}
        {...props}
      />

      {error && (
        <span className="input-error-message">
          {error}
        </span>
      )}
    </div>
  )
}

export default Input
