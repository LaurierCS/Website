/** Accessible full and half star display shared by the feedback summary, table and phone rows. */
import { Star, StarHalf } from 'lucide-react';

export function RatingStars({ rating, label }: { rating: number; label?: string }) {
  const halfSteps = Math.round(rating * 2);
  const fullStars = Math.floor(halfSteps / 2);
  const hasHalfStar = halfSteps % 2 === 1;
  const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);
  return (
    <span role="img" aria-label={label ?? `${rating} out of 5 stars`} className="inline-flex whitespace-nowrap text-yellow">
      {Array.from({ length: fullStars }, (_, index) => <Star key={`full-${index}`} aria-hidden="true" className="size-4 fill-current" />)}
      {hasHalfStar && <StarHalf aria-hidden="true" className="size-4 fill-current" />}
      {Array.from({ length: emptyStars }, (_, index) => <Star key={`empty-${index}`} aria-hidden="true" className="size-4" />)}
    </span>
  );
}
