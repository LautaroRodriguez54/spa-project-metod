import type { HTMLAttributes } from 'react'

type CardHeaderProps = HTMLAttributes<HTMLDivElement>

function CardHeader({
  className = '',
  ...props
}: CardHeaderProps) {
  const classes = ['card-header', className]
    .filter(Boolean)
    .join(' ')

  return <div className={classes} {...props} />
}

export default CardHeader
