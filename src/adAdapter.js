// Deliberately inert ad adapter.
// Platform SDKs are not loaded in this build. These named placements are safe no-ops
// until a portal is selected and its SDK is integrated in a later release.

const KNOWN_PLACEMENTS = new Set([
  'event_start_interstitial',
  'between_events_interstitial',
  'crash_retry_rewarded',
]);

export const adAdapter = Object.freeze({
  placement(name) {
    if (!KNOWN_PLACEMENTS.has(name)) return false;
    // Intentionally do nothing: never pause, block, or alter gameplay.
    return false;
  },
  async rewarded(name) {
    if (name !== 'crash_retry_rewarded') return false;
    // No rewarded ad is available until a portal SDK is integrated.
    return false;
  },
});
