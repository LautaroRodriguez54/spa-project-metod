import type { HTMLAttributes } from 'react'

type CardContentProps = HTMLAttributes<HTMLDivElement>

function CardContent({
  className = '',
  ...props
}: CardContentProps) {
  const classes = ['card-content', className]
    .filter(Boolean)
    .join(' ')

  return <div className={classes} {...props} />
}

export default CardContent
