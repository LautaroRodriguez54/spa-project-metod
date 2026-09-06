import type { HTMLAttributes } from 'react'

interface CardFooterProps extends HTMLAttributes<HTMLDivElement> {}

function CardFooter({
  className = '',
  ...props
}: CardFooterProps) {
  const classes = ['card-footer', className]
    .filter(Boolean)
    .join(' ')

  return <div className={classes} {...props} />
}

export default CardFooter