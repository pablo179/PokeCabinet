import { useRef, useState, type FormEvent } from 'react'
import { printedNumber } from '../features/inventory/cardRegistration'
import { suggestSets } from '../features/inventory/suggestSets'

type Props = {
  code: string
  changeSet: (code: string) => void
  onNumber: (printed: string) => void
  focusNumber: boolean
}
export function PrintingFields({ code, changeSet, onNumber, focusNumber }: Props) {
  const [expanded, setExpanded] = useState(false)
  const codeInput = useRef<HTMLInputElement>(null)
  const printedInput = useRef<HTMLInputElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const matches = expanded ? suggestSets(code) : []
  function chooseSet(value: string) {
    changeSet(value)
    setExpanded(false)
    printedInput.current?.focus()
  }

  function formatNumber(event: FormEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const deletion = (event.nativeEvent as InputEvent).inputType?.startsWith('delete') ?? false
    const next = printedNumber(input.value, input.selectionStart ?? input.value.length, deletion)
    if (input.value !== next.value) {
      input.value = next.value
      input.setSelectionRange(next.cursor, next.cursor)
    }
    onNumber(next.value)
  }

  return (
    <>
      <div className="pair">
        <label>
          Expansión
          <input
            required
            id="code"
            ref={codeInput}
            value={code}
            onChange={(e) => {
              changeSet(e.currentTarget.value)
              setExpanded(true)
            }}
            onFocus={(e) => {
              e.currentTarget.select()
              setExpanded(true)
            }}
            onBlur={(e) => {
              if (!menu.current?.contains(e.relatedTarget)) setExpanded(false)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setExpanded(false)
              if (e.key === 'ArrowDown' && matches.length) {
                e.preventDefault()
                menu.current?.querySelector('button')?.focus()
              }
            }}
            autoComplete="off"
            aria-controls="suggestions"
            aria-expanded={matches.length > 0}
            maxLength={24}
            placeholder="MEG"
            autoCapitalize="characters"
          />
        </label>
        <label>
          Número
          <input
            required
            id="number"
            ref={printedInput}
            autoFocus={focusNumber}
            onInput={formatNumber}
            inputMode="numeric"
            maxLength={24}
            placeholder="076/132"
            autoComplete="off"
          />
        </label>
      </div>
      <div
        id="suggestions"
        ref={menu}
        hidden={!matches.length}
        onBlur={(event) => {
          if (
            !event.currentTarget.contains(event.relatedTarget) &&
            event.relatedTarget !== codeInput.current
          )
            setExpanded(false)
        }}
      >
        {matches.map(([value, title]) => (
          <button
            key={value + title}
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => chooseSet(value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                codeInput.current?.focus()
                setExpanded(false)
              }
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault()
                const next =
                  event.key === 'ArrowDown'
                    ? event.currentTarget.nextElementSibling
                    : event.currentTarget.previousElementSibling
                if (next instanceof HTMLElement) next.focus()
              }
            }}
          >
            <b>{value}</b> {title}
          </button>
        ))}
      </div>
    </>
  )
}
