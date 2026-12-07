import type { ButtonHTMLAttributes } from 'react'
import './Button.css'

type ButtonVariant = 'primary' | 'secondary' | 'danger'
type ButtonSize = 'small' | 'medium' | 'large'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
}

function Button({
  variant = 'primary',
  size = 'medium',
  className = '',
  ...props
}: ButtonProps) {
  const classes = [
    'button',
    variant,
    size,
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return <button className={classes} {...props} />
}

export default Button
