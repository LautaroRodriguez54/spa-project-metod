import type { SelectHTMLAttributes } from 'react'
import './Select.css'

interface SelectProps
  extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  error?: string
}

function Select({
  label,
  error,
  id,
  className = '',
  children,
  ...props
}: SelectProps) {
  const selectId = id ?? props.name

  const classes = [
    'select',
    error ? 'select-error' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="select-field">
      {label && (
        <label htmlFor={selectId}>
          {label}
        </label>
      )}

      <select
        id={selectId}
        className={classes}
        {...props}
      >
        {children}
      </select>

      {error && (
        <span className="select-error-message">
          {error}
        </span>
      )}
    </div>
  )
}

export default Select
