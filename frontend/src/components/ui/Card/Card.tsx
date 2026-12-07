import type { HTMLAttributes } from 'react'
import './Card.css'

type CardProps = HTMLAttributes<HTMLDivElement>

function Card({
  className = '',
  ...props
}: CardProps) {
  const classes = ['card', className]
    .filter(Boolean)
    .join(' ')

  return <div className={classes} {...props} />
}

export default Card
