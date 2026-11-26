type ReviewedStill = { start: number; end?: number; pending: boolean };

// The image order follows the FitVisionAI instructions for each specific variant.
export const gymVisualReviewedStills: Partial<Record<string, ReviewedStill>> = {
  'repdb:barbell-zercher-squat-hold': {
    start: require('../../assets/gym-visual/stills/0127/start.webp'),
    end: require('../../assets/gym-visual/stills/0127/end.webp'),
    pending: false,
  },
  'repdb:handstand-hold': {
    start: require('../../assets/gym-visual/stills/3302/end.webp'),
    pending: false,
  },
  'repdb:hanging-knee-raise': {
    start: require('../../assets/gym-visual/stills/0472/start.webp'),
    end: require('../../assets/gym-visual/stills/0472/end.webp'),
    pending: false,
  },
  'repdb:hanging-l-sit': {
    start: require('../../assets/gym-visual/stills/0475/start.webp'),
    end: require('../../assets/gym-visual/stills/0475/end.webp'),
    pending: false,
  },
  'repdb:incline-db-press': {
    start: require('../../assets/gym-visual/stills/0314/end.webp'),
    end: require('../../assets/gym-visual/stills/0314/start.webp'),
    pending: false,
  },
  'repdb:isometric-split-squat': {
    start: require('../../assets/gym-visual/stills/2368/start.webp'),
    end: require('../../assets/gym-visual/stills/2368/end.webp'),
    pending: false,
  },
  'repdb:straight-bar-cable-front-raise': {
    start: require('../../assets/gym-visual/stills/0162/start.webp'),
    end: require('../../assets/gym-visual/stills/0162/end.webp'),
    pending: false,
  },
};
