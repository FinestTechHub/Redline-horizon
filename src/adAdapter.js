// Portal-neutral ad placement contract. Deliberately inert until a portal is
// selected and its SDK is integrated in a separate, approved release.
const placements = Object.freeze({
  START_OF_EVENT: 'start-of-event',
  BETWEEN_EVENTS: 'between-events',
  REWARDED_RETRY: 'rewarded-retry',
});

export const adAdapter = Object.freeze({
  placements,
  show(_placement, _options = {}) {
    // No SDK, network request, pause, delay, or gameplay side effect.
    return false;
  },
  showBanner(_placement = 'hud') {
    // Intentionally banner-free until a portal integration is approved.
    return false;
  },
});
