import { Check, Coffee, Nfc, ShoppingBag, TrainFront } from 'lucide-react'
import { useEffect, useState } from 'react'

import { CARDS } from '../data'
import { AppHeader, Sheet } from '../components/ui'
import { useOS } from '../store'
import type { AppProps } from '../types'

export function WalletApp({ close }: AppProps) {
  const { toast, tap } = useOS()
  const [cardId, setCardId] = useState(CARDS[0].id)
  const [paying, setPaying] = useState(false)
  const [paid, setPaid] = useState(false)
  const card = CARDS.find((item) => item.id === cardId) ?? CARDS[0]

  useEffect(() => {
    if (!paying || paid) return
    const timer = window.setTimeout(() => {
      setPaid(true)
      tap([12, 40, 12])
    }, 1500)
    return () => window.clearTimeout(timer)
  }, [paying, paid, tap])

  const openPay = () => {
    setPaid(false)
    setPaying(true)
  }

  return (
    <div className="app wallet-app">
      <AppHeader title="Wallet" subtitle="Two cards · cover payments" onBack={close} />
      <div className="app-scroll">
        <div className="wallet-cards">
          {CARDS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`wallet-card ${item.id === card.id ? 'is-selected' : ''}`}
              style={{ background: `linear-gradient(145deg, ${item.tone[0]}, ${item.tone[1]})` }}
              onClick={() => setCardId(item.id)}
              aria-pressed={item.id === card.id}
            >
              <span className="wallet-card-top">
                <span>{item.name}</span>
                <Nfc size={24} />
              </span>
              <span className="wallet-card-digits">{item.digits}</span>
              <span className="wallet-card-foot">
                <span>A. RIVEROS</span>
                <span>{item.balance}</span>
              </span>
            </button>
          ))}
        </div>

        <button type="button" className="primary-button wallet-pay" onClick={openPay}>
          <Nfc size={24} /> Pay with {card.name}
        </button>

        <section className="wallet-recent">
          <div className="section-head">
            <h2>Recent</h2>
            <span>{card.name}</span>
          </div>
          <ul>
            <li>
              <span className="wallet-icon"><Coffee size={22} /></span>
              <span><strong>Fábrica Coffee</strong><em>Today · 08:42</em></span>
              <span className="wallet-amount">− €3.40</span>
            </li>
            <li>
              <span className="wallet-icon"><TrainFront size={22} /></span>
              <span><strong>Metro</strong><em>Yesterday · 18:10</em></span>
              <span className="wallet-amount">− €1.65</span>
            </li>
            <li>
              <span className="wallet-icon"><ShoppingBag size={22} /></span>
              <span><strong>Paper & Print</strong><em>Mon · 12:06</em></span>
              <span className="wallet-amount">− €18.90</span>
            </li>
          </ul>
        </section>
        <p className="app-footnote">A simulation: no card data is read, sent or stored.</p>
      </div>

      <Sheet
        open={paying}
        onClose={() => {
          setPaying(false)
          if (paid) toast('Payment complete')
        }}
        title="Hold near reader"
      >
        <div className="pay-sheet">
          <div className={`pay-pulse ${paid ? 'is-paid' : ''}`}>
            {paid ? <Check size={54} /> : <Nfc size={54} />}
          </div>
          <p>{paid ? 'Paid €3.40' : 'Waiting for the terminal…'}</p>
          <span>{paid ? 'Fábrica Coffee · Everyday card' : 'This is a demo transaction — nothing is charged.'}</span>
          <button
            type="button"
            className="primary-button"
            onClick={() => {
              setPaying(false)
              if (paid) toast('Payment complete')
            }}
          >
            {paid ? 'Done' : 'Cancel'}
          </button>
        </div>
      </Sheet>
    </div>
  )
}
