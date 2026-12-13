import { useId } from 'react'
import { MARCA_DESENVOLVEDOR } from '../../config/desenvolvedor'

export default function MarcaDesenvolvedor({ tamanho = 20, prefixo = '', className = '' }) {
  const id = `ml-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

  return (
    <span
      className={className}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'inherit' }}
    >
      <svg
        width={tamanho}
        height={tamanho}
        viewBox="0 0 512 512"
        role="img"
        aria-label={MARCA_DESENVOLVEDOR}
        style={{ flex: '0 0 auto' }}
      >
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#a78bfa" />
            <stop offset="1" stopColor="#6d28d9" />
          </linearGradient>
        </defs>
        <rect x="16" y="16" width="480" height="480" rx="120" fill={`url(#${id})`} />
        <path
          d="M132 356V168l124 122 124-122v188"
          fill="none"
          stroke="#ffffff"
          strokeWidth="46"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="392" cy="384" r="20" fill="#7cf5c4" />
      </svg>
      <span style={{ fontWeight: 700, letterSpacing: '0.01em', whiteSpace: 'nowrap' }}>
        {prefixo ? `${prefixo} ` : ''}
        {MARCA_DESENVOLVEDOR}
      </span>
    </span>
  )
}
