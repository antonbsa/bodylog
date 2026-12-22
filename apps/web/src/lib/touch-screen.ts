/** Matches when the main pointer is a finger, so a laptop with a touch screen still counts as a desktop. */
export const TOUCH_SCREEN_QUERY = "(pointer: coarse)"

export function isTouchScreen(): boolean {
  return window.matchMedia(TOUCH_SCREEN_QUERY).matches
}
