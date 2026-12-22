import { useRef, type SyntheticEvent } from "react"

import { selectValue } from "@/lib/text-field"
import { isTouchScreen } from "@/lib/touch-screen"

type InputEvent = SyntheticEvent<HTMLInputElement>

/** On a touch screen, focusing the input selects its whole value so typing replaces it; a tap on the already focused input places the caret. */
export function useSelectOnTouch() {
  const isFocusFromThisTap = useRef(false)

  return {
    onClick: (event: InputEvent) => {
      // The browser places the caret after focus, which drops the selection made there.
      if (isFocusFromThisTap.current && isTouchScreen()) {
        selectValue(event.currentTarget)
      }
    },
    onFocus: (event: InputEvent) => {
      isFocusFromThisTap.current = true

      if (isTouchScreen()) {
        selectValue(event.currentTarget)
      }
    },
    onPointerDown: () => {
      isFocusFromThisTap.current = false
    },
  }
}
