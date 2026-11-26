export function AdBanner() {
  return null;
}

export function AdPrivacy() {
  return null;
}

export function useFullscreenAd(_format: 'interstitial' | 'rewarded') {
  return { status: 'unavailable', show: (_reward?: () => void) => {} };
}
