import reviews from './exercise-media-review.json' with { type: 'json' };

type ReviewStatus = 'visually-verified' | 'technical-only' | 'uncertain' | 'incorrect' | 'replaced' | 'pending';
type MediaReview = { status: ReviewStatus; hidePeak?: boolean; swapPhases?: boolean; blockGeneration?: boolean };

const entries: Record<string, MediaReview> = reviews as Record<string, MediaReview>;

export function exerciseMediaReview(id: string, hasMedia = true): MediaReview {
  return entries[id] ?? { status: hasMedia ? 'technical-only' : 'pending' };
}

export function exerciseMediaBlocksGeneration(id: string) {
  const review = exerciseMediaReview(id);
  return review.status === 'incorrect' || Boolean(review.blockGeneration);
}
