import { useEffect, useRef, type ClipboardEvent, type Ref } from "react"

import {
  appendDigit,
  deleteDigit,
  digitsFromFieldValue,
  digitsFromPastedText,
  formatMaskedDigits,
} from "@/lib/numeric-mask"
import { getDecimalSeparator } from "@/lib/number-format"
import { useLanguage } from "@/hooks/use-language"
import { useSelectOnTouch } from "@/hooks/use-select-on-touch"
import { isTouchScreen } from "@/lib/touch-screen"

type MaskedNumberInputProps = {
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  className?: string
  decimals: number
  digits: string
  id: string
  inputRef?: Ref<HTMLInputElement>
  maxDigits: number
  onBlur?: () => void
  onDigitsChange: (digits: string) => void
}

/** Controlled right-to-left numeric input: typing appends digits, or replaces a selected value, and the caret stays at the end. */
export function MaskedNumberInput({
  className,
  decimals,
  digits,
  inputRef,
  maxDigits,
  onBlur,
  onDigitsChange,
  ...inputProps
}: MaskedNumberInputProps) {
  const { language } = useLanguage()
  const decimalSeparator = getDecimalSeparator(language)
  const elementRef = useRef<HTMLInputElement | null>(null)
  const selectOnTouch = useSelectOnTouch()
  const latest = useRef({ digits, maxDigits, onDigitsChange })

  latest.current = { digits, maxDigits, onDigitsChange }

  // Typing and deleting are handled before the browser edits the value, so
  // the caret position never changes which digit is affected.
  useEffect(() => {
    const element = elementRef.current

    if (!element) {
      return
    }

    function handleBeforeInput(event: InputEvent) {
      const current = latest.current
      const hasSelection = element!.selectionStart !== element!.selectionEnd

      if (event.inputType === "insertText" && event.data) {
        event.preventDefault()
        current.onDigitsChange(
          appendDigit(
            current.digits,
            event.data,
            current.maxDigits,
            hasSelection,
          ),
        )

        // Typing the digit already shown changes nothing to render, which would leave it selected for the next one to replace.
        if (/^\d$/.test(event.data)) {
          moveCaretToEnd()
        }
      } else if (event.inputType.startsWith("delete")) {
        event.preventDefault()
        current.onDigitsChange(deleteDigit(current.digits, hasSelection))
      }
    }

    element.addEventListener("beforeinput", handleBeforeInput)

    return () => element.removeEventListener("beforeinput", handleBeforeInput)
  }, [])

  function setRefs(element: HTMLInputElement | null) {
    elementRef.current = element

    if (typeof inputRef === "function") {
      inputRef(element)
    } else if (inputRef) {
      inputRef.current = element
    }
  }

  function moveCaretToEnd() {
    const element = elementRef.current

    // Typing can advance focus to the next field, and Safari focuses an input whose selection is set.
    if (element && document.activeElement === element) {
      const end = element.value.length

      element.setSelectionRange(end, end)
    }
  }

  // Keep the caret at the end after every render of a focused field.
  useEffect(() => {
    moveCaretToEnd()
  }, [digits])

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault()

    const pasted = digitsFromPastedText(
      event.clipboardData.getData("text"),
      decimals,
      maxDigits,
    )

    if (pasted !== null) {
      onDigitsChange(pasted)
    }
  }

  return (
    <input
      {...inputProps}
      autoComplete="off"
      className={className}
      inputMode="numeric"
      onBlur={onBlur}
      onChange={(event) =>
        onDigitsChange(
          digitsFromFieldValue(event.target.value, digits, maxDigits),
        )
      }
      onClick={(event) => {
        setTimeout(moveCaretToEnd, 0)
        selectOnTouch.onClick(event)
      }}
      onFocus={(event) => {
        if (!isTouchScreen()) {
          setTimeout(moveCaretToEnd, 0)
        }

        selectOnTouch.onFocus(event)
      }}
      onPaste={handlePaste}
      onPointerDown={selectOnTouch.onPointerDown}
      placeholder={decimals > 0 ? `0${decimalSeparator}0` : "0"}
      ref={setRefs}
      type="text"
      value={formatMaskedDigits(digits, decimals, decimalSeparator)}
    />
  )
}
