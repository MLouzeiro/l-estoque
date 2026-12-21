import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const storageState = vi.hoisted(() => ({
  uploads: [],
  publicUrl: 'https://cdn.exemplo/produtos/imagem.jpg',
}))

vi.mock('../../src/lib/supabaseClient', () => ({
  supabase: {
    storage: {
      from: (bucket) => ({
        upload: async (path, file, options) => {
          storageState.uploads.push({ bucket, path, file, options })
          return { error: null }
        },
        getPublicUrl: (path) => ({
          data: { publicUrl: `${storageState.publicUrl}?path=${path}` },
        }),
      }),
    },
  },
}))

import {
  buscarImagensOpenverse,
  normalizarImagemOpenverse,
  uploadImagemProduto,
} from '../../src/sistemas/estoque-pdv/produtoImagemService'

const ORG_ID = '11111111-1111-4111-8111-111111111111'

beforeEach(() => {
  storageState.uploads = []
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('produtoImagemService', () => {
  it('normaliza resultado do Openverse', () => {
    const imagem = normalizarImagemOpenverse({
      id: 'img-1',
      title: 'Pizza',
      url: 'https://img/pizza.jpg',
      thumbnail: 'https://img/pizza-thumb.jpg',
      creator: 'Autor',
      license: 'cc-by',
    })

    expect(imagem).toMatchObject({
      id: 'img-1',
      titulo: 'Pizza',
      url: 'https://img/pizza.jpg',
      thumbnail: 'https://img/pizza-thumb.jpg',
    })
    expect(normalizarImagemOpenverse({})).toBeNull()
  })

  it('busca imagens no Openverse com o termo informado', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [
          {
            id: 'img-1',
            title: 'Pizza',
            url: 'https://img/pizza.jpg',
            thumbnail: 'https://img/pizza-thumb.jpg',
          },
        ],
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const resultados = await buscarImagensOpenverse('pizza calabresa', 3)

    expect(resultados).toHaveLength(1)
    const url = new URL(fetchMock.mock.calls[0][0])
    expect(url.searchParams.get('q')).toBe('pizza calabresa')
    expect(url.searchParams.get('page_size')).toBe('3')
  })

  it('não chama a API quando o termo está vazio', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    await expect(buscarImagensOpenverse('   ')).resolves.toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('envia a imagem para o bucket da organização', async () => {
    const file = new File(['imagem'], 'pizza.png', { type: 'image/png' })
    const url = await uploadImagemProduto(ORG_ID, file)

    expect(url).toContain('https://cdn.exemplo/produtos/imagem.jpg')
    expect(storageState.uploads).toHaveLength(1)
    expect(storageState.uploads[0].bucket).toBe('imagens-produtos')
    expect(storageState.uploads[0].path.startsWith(`${ORG_ID}/`)).toBe(true)
    expect(storageState.uploads[0].path.endsWith('.png')).toBe(true)
  })

  it('rejeita arquivo que não seja imagem', async () => {
    const file = new File(['texto'], 'arquivo.txt', { type: 'text/plain' })
    await expect(uploadImagemProduto(ORG_ID, file)).rejects.toThrow('O arquivo precisa ser uma imagem JPG, PNG, WEBP ou GIF.')
    expect(storageState.uploads).toHaveLength(0)
  })
})

describe('produtoImagemService - tipos permitidos', () => {
  it('recusa SVG e HTML mesmo sendo image/* ou text/*', async () => {
    const { uploadImagemProduto } = await import('../../src/sistemas/estoque-pdv/produtoImagemService')
    const svg = new File(['<svg/>'], 'x.svg', { type: 'image/svg+xml' })
    const html = new File(['<b>'], 'x.png', { type: 'text/html' })
    await expect(uploadImagemProduto('11111111-1111-4111-8111-111111111111', svg)).rejects.toThrow('JPG, PNG, WEBP ou GIF')
    await expect(uploadImagemProduto('11111111-1111-4111-8111-111111111111', html)).rejects.toThrow('JPG, PNG, WEBP ou GIF')
  })

  it('usa a extensão do tipo real, não do nome do arquivo', async () => {
    const { uploadImagemProduto } = await import('../../src/sistemas/estoque-pdv/produtoImagemService')
    const file = new File(['img'], 'foto.html', { type: 'image/webp' })
    await uploadImagemProduto('11111111-1111-4111-8111-111111111111', file)
    const ultimo = storageState.uploads[storageState.uploads.length - 1]
    expect(ultimo.path.endsWith('.webp')).toBe(true)
  })
})
