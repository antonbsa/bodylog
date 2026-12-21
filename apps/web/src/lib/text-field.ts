const TEXT_FIELD =
  'input:not([type="checkbox"], [type="radio"], [type="button"], [type="submit"], [type="range"], [type="date"], [type="time"]), textarea, [contenteditable="true"]'

/** Whether focusing the target brings up the on-screen keyboard. */
export function isTextField(target: EventTarget | null): target is HTMLElement {
  return target instanceof HTMLElement && target.matches(TEXT_FIELD)
}

/**
 * Focuses a field without iOS panning the page to keep it above the keyboard: Safari ignores `preventScroll` inside a transformed container such as a sheet sliding in,
 * but finds nothing to reveal while the field sits above the screen. The field moves back before anything is painted.
 */
export function focusWithoutPan(field: HTMLElement) {
  const { opacity, transform, transition } = field.style

  field.style.transition = "none"
  field.style.opacity = "0"
  field.style.transform = "translateY(-2000px)"

  try {
    field.focus({ preventScroll: true })
  } finally {
    field.style.transform = transform
    field.style.opacity = opacity
    field.style.transition = transition
  }
}
