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

/** Selects the whole value once the browser has placed its caret, unless the user has already typed or left. */
export function selectValue(field: HTMLInputElement) {
  const { value } = field

  if (value === "" || !isTextField(field)) {
    return
  }

  setTimeout(async () => {
    // iOS draws a selection where the field is at that moment and doesn't move it with a sliding sheet.
    await Promise.allSettled(
      document
        .getAnimations()
        .filter(
          ({ effect }) =>
            effect instanceof KeyframeEffect && effect.target?.contains(field),
        )
        .map((animation) => animation.finished),
    )

    if (document.activeElement === field && field.value === value) {
      field.setSelectionRange(0, value.length)
    }
  }, 0)
}
