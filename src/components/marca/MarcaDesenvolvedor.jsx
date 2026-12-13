import { MARCA_DESENVOLVEDOR } from '../../config/desenvolvedor'
import { MARCA_MLOUZEIRO_CONTEUDO } from './marcaMlouzeiroSvg'

export default function MarcaDesenvolvedor({ tamanho = 20, prefixo = '', className = '' }) {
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
        dangerouslySetInnerHTML={{ __html: MARCA_MLOUZEIRO_CONTEUDO }}
      />
      <span style={{ fontWeight: 700, letterSpacing: '0.01em', whiteSpace: 'nowrap' }}>
        {prefixo ? `${prefixo} ` : ''}
        {MARCA_DESENVOLVEDOR}
      </span>
    </span>
  )
}
