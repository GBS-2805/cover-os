import { Delete } from 'lucide-react'
import { useState } from 'react'

import { AppHeader } from '../components/ui'
import type { AppProps } from '../types'

const OPS = ['÷', '×', '−', '+'] as const

function format(value: number) {
  if (!Number.isFinite(value)) return 'Error'
  const rounded = Math.round(value * 1e10) / 1e10
  return String(rounded)
}

export function CalculatorApp({ close }: AppProps) {
  const [display, setDisplay] = useState('0')
  const [stored, setStored] = useState<number | null>(null)
  const [operator, setOperator] = useState<string | null>(null)
  const [fresh, setFresh] = useState(true)
  const [history, setHistory] = useState('')

  const inputDigit = (digit: string) => {
    setDisplay((prev) => {
      if (fresh || prev === '0' || prev === 'Error') return digit
      return prev.length < 12 ? prev + digit : prev
    })
    setFresh(false)
  }

  const inputDot = () => {
    if (fresh) {
      setDisplay('0.')
      setFresh(false)
      return
    }
    if (!display.includes('.')) setDisplay(`${display}.`)
  }

  const compute = (a: number, b: number, op: string) => {
    switch (op) {
      case '+':
        return a + b
      case '−':
        return a - b
      case '×':
        return a * b
      case '÷':
        return b === 0 ? Number.NaN : a / b
      default:
        return b
    }
  }

  const chooseOperator = (op: string) => {
    const current = Number(display)
    if (stored !== null && operator && !fresh) {
      const result = compute(stored, current, operator)
      setStored(result)
      setDisplay(format(result))
      setHistory(`${format(result)} ${op}`)
    } else {
      setStored(current)
      setHistory(`${format(current)} ${op}`)
    }
    setOperator(op)
    setFresh(true)
  }

  const equals = () => {
    if (stored === null || !operator) return
    const current = Number(display)
    const result = compute(stored, current, operator)
    setHistory(`${format(stored)} ${operator} ${format(current)} =`)
    setDisplay(format(result))
    setStored(null)
    setOperator(null)
    setFresh(true)
  }

  const clear = () => {
    setDisplay('0')
    setStored(null)
    setOperator(null)
    setHistory('')
    setFresh(true)
  }

  const back = () => {
    if (fresh || display === 'Error') {
      setDisplay('0')
      return
    }
    setDisplay(display.length <= 1 ? '0' : display.slice(0, -1))
  }

  const keys: { label: string; action: () => void; kind?: string; icon?: boolean }[] = [
    { label: 'AC', action: clear, kind: 'fn' },
    { label: '⌫', action: back, kind: 'fn', icon: true },
    { label: '%', action: () => { setDisplay(format(Number(display) / 100)); setFresh(true) }, kind: 'fn' },
    { label: '÷', action: () => chooseOperator('÷'), kind: 'op' },
    ...['7', '8', '9'].map((d) => ({ label: d, action: () => inputDigit(d) })),
    { label: '×', action: () => chooseOperator('×'), kind: 'op' },
    ...['4', '5', '6'].map((d) => ({ label: d, action: () => inputDigit(d) })),
    { label: '−', action: () => chooseOperator('−'), kind: 'op' },
    ...['1', '2', '3'].map((d) => ({ label: d, action: () => inputDigit(d) })),
    { label: '+', action: () => chooseOperator('+'), kind: 'op' },
    { label: '±', action: () => { setDisplay(format(Number(display) * -1)); setFresh(false) } },
    ...['0', '.'].map((d) => ({ label: d, action: () => (d === '.' ? inputDot() : inputDigit(d)) })),
    { label: '=', action: equals, kind: 'equals' },
  ]

  return (
    <div className="app calculator-app">
      <AppHeader title="Calculator" subtitle="Everyday arithmetic" onBack={close} />
      <div className="calc-display" aria-live="polite">
        <p className="calc-history">{history || '\u00a0'}</p>
        <p className="calc-value">{display}</p>
      </div>
      <div className="calc-keys">
        {keys.map((key) => (
          <button
            key={key.label}
            type="button"
            className={`calc-key ${key.kind ?? ''} ${operator === key.label ? 'is-armed' : ''}`}
            onClick={key.action}
            aria-label={key.icon ? 'Backspace' : key.label}
          >
            {key.icon ? <Delete size={28} /> : key.label}
          </button>
        ))}
      </div>
      <p className="calc-note">Tip: the ÷, ×, − and + keys chain calculations.</p>
      <span className="sr-only">{OPS.join(' ')}</span>
    </div>
  )
}
