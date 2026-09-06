import type { ImgHTMLAttributes } from 'react'

interface CardImageProps extends ImgHTMLAttributes<HTMLImageElement> {}

function CardImage({
  className = '',
  ...props
}: CardImageProps) {
  const classes = ['card-image', className]
    .filter(Boolean)
    .join(' ')

  return <img className={classes} {...props} />
}

export default CardImage