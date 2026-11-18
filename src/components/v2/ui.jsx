import { createContext, useContext, useEffect, useRef, useState } from 'react'

/* ================= Toast global ================= */
export const toastEmitter = new EventTarget()
export function toast(msg) {
  toastEmitter.dispatchEvent(new CustomEvent('toast', { detail: msg }))
}

/* ================= Modal / Drawer ================= */
export function Modal({ id, title, subtitle, onClose, children, footer, maxW = 520 }) {
  return (
    <div className="overlay" id={id} onClick={(e) => { if (e.target === e.currentTarget) onClose?.() }}>
      <div className="modal" style={{ maxWidth: maxW }}>
        <div className="modal-head">
          <div>
            <h3>{title}</h3>
            {subtitle && <p className="sub">{subtitle}</p>}
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Fechar">✕</button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  )
}

export function Drawer({ title, subtitle, onClose, children, footer, maxW = 480 }) {
  return (
    <div className="drawer-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose?.() }}>
      <div className="drawer" style={{ maxWidth: maxW }}>
        <div className="drawer-head">
          <div className="drawer-top">
            <div style={{ flex: 1 }}>
              <h3>{title}</h3>
              {subtitle && <p className="sub">{subtitle}</p>}
            </div>
            <button className="modal-close" onClick={onClose} aria-label="Fechar">✕</button>
          </div>
        </div>
        {children}
        {footer && <div className="drawer-foot">{footer}</div>}
      </div>
    </div>
  )
}

export function KV({ k, v }) {
  return <div className="kv"><span>{k}</span><b>{v}</b></div>
}

/* ================= Blocos visuais ================= */
export function PageHead({ title, sub, actions }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {actions && <div style={{ display: 'flex', gap: 10 }}>{actions}</div>}
    </div>
  )
}

export function Card({ className = '', children, ...rest }) {
  return <div className={`card ${className}`} {...rest}>{children}</div>
}

export function KpiCard({ label, value, delta, deltaUp = true, icon, footer }) {
  return (
    <div className="card kpi">
      <div className="k-top">
        <span className="k-label">{label}</span>
        {icon && <span className="k-icon">{icon}</span>}
      </div>
      <div className="k-value">{value}</div>
      {delta && <div className={`k-delta ${deltaUp ? 'up' : 'down'}`}>{deltaUp ? '▲' : '▼'} {delta}</div>}
      {footer && <div className="k-footer">{footer}</div>}
    </div>
  )
}

const badgeClass = { green: 'b-green', red: 'b-red', amber: 'b-amber', blue: 'b-blue', violet: 'b-violet', gray: 'b-gray', v2: 'b-v2' }
export function Badge({ color = 'gray', children, dot = false }) {
  return <span className={`badge ${badgeClass[color]}`}>{dot && <i className="dot" style={{ background: 'currentColor' }} />}{children}</span>
}

/* ================= Form fields ================= */
export function Field({ label, children }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
    </div>
  )
}

export function MoneyInput({ value, onChange, ...rest }) {
  return <input type="number" step="0.01" min="0" value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
}

/* ================= Hooks utilitários ================= */
export function useEscape(fn, active = true) {
  useEffect(() => {
    if (!active) return undefined
    const h = (e) => { if (e.key === 'Escape') fn() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [fn, active])
}

export function useClickOutside(ref, fn, active = true) {
  useEffect(() => {
    if (!active) return undefined
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) fn() }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [ref, fn, active])
}

export function useToastHost() {
  const [msg, setMsg] = useState(null)
  const [show, setShow] = useState(false)
  const timer = useRef(null)
  useEffect(() => {
    const h = (e) => {
      setMsg(e.detail)
      setShow(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setShow(false), 2600)
    }
    toastEmitter.addEventListener('toast', h)
    return () => {
      toastEmitter.removeEventListener('toast', h)
      clearTimeout(timer.current)
    }
  }, [])
  return { msg, show }
}
