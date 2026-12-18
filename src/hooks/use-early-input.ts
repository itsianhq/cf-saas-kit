import { useEffect, useEffectEvent, useRef } from "react"

/**
 * Password managers and fast typists fill the server-rendered input before
 * React is listening. This reports that text once the page is interactive, or
 * the state behind the input would still think it's empty.
 */
export function useEarlyInput(onValue: (value: string) => void) {
  const ref = useRef<HTMLInputElement>(null)
  const report = useEffectEvent(onValue)
  useEffect(() => {
    if (ref.current?.value) report(ref.current.value)
  }, [])
  return ref
}
