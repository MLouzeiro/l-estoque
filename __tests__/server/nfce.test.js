import { describe, expect, it } from 'vitest'
import forge from 'node-forge'
import { SignedXml } from 'xml-crypto'
import {
  digitoChave,
  montarChave,
  ratear,
  tPagDaForma,
  crtDoRegime,
  pendenciasEmitente,
  montarNfceXml,
  montarQrCode,
  infNfeSupl,
  inserirSupl,
  envelopeAutorizacao,
  montarEventoCancelamento,
  lerRetornoAutorizacao,
  lerRetornoEvento,
  montarNfeProc,
  urlsDaUf,
  TEXTO_HOMOLOGACAO,
} from '../../server/nfce/nfceXml.js'
import { assinar } from '../../server/nfce/sefaz.js'
import { juntarVendas } from '../../api/nfce.js'
import { lerNfceXml, htmlDanfeNfce, formatarChave } from '../../src/sistemas/financeiro/nfceDanfe.js'

const emitente = {
  cnpj: '12.345.678/0001-95',
  inscricao_estadual: '12.345.678-9',
  razao_social: 'Pizzaria Teste LTDA',
  nome_fantasia: 'Pizzaria Teste',
  endereco: 'Rua Grande',
  numero: '100',
  bairro: 'Centro',
  municipio: 'São Luís',
  municipio_codigo: '2111300',
  uf: 'MA',
  cep: '65010-000',
  telefone: '(98) 98888-0000',
  regime_tributario: 'simples',
  nfce_ncm_padrao: '21069090',
  nfce_cfop_padrao: '5102',
  nfce_csosn_padrao: '102',
}

const venda = {
  total: 99,
  desconto: 5,
  taxa_servico: 9,
  forma_pagamento: 'dinheiro',
  pagamento_detalhes: { valor_recebido: 100 },
  modalidade: 'mesa',
}

const itens = [
  { nome_produto: 'Pizza Calabresa G', qtd: 1, preco_unitario: 60, produto: { codigo: 'PZ01', ncm: '19059090' } },
  { nome_produto: 'Refrigerante 2L', qtd: 2, preco_unitario: 17.5, produto: { codigo: 'RF02', csosn: '500', sigla: 'un' } },
]

function montar(extra = {}) {
  return montarNfceXml({
    emitente,
    venda,
    itens,
    numero: 15,
    serie: 1,
    tpAmb: 2,
    cNF: '12345678',
    dhEmi: '2026-12-28T20:15:00-03:00',
    ...extra,
  })
}

function certificadoDeTeste() {
  const chaves = forge.pki.rsa.generateKeyPair(1024)
  const cert = forge.pki.createCertificate()
  cert.publicKey = chaves.publicKey
  cert.serialNumber = '01'
  cert.validity.notBefore = new Date(2026, 0, 1)
  cert.validity.notAfter = new Date(2027, 0, 1)
  const attrs = [{ name: 'commonName', value: 'PIZZARIA TESTE:12345678000195' }]
  cert.setSubject(attrs)
  cert.setIssuer(attrs)
  cert.sign(chaves.privateKey, forge.md.sha256.create())
  return {
    privateKeyPem: forge.pki.privateKeyToPem(chaves.privateKey),
    certPem: forge.pki.certificateToPem(cert),
  }
}

describe('NFC-e: chave de acesso e regras', () => {
  it('calcula o dígito verificador (exemplo do manual)', () => {
    expect(digitoChave('5206043300991100250655012000000780026730161')).toBe(5)
  })

  it('monta chave de 44 dígitos com modelo 65', () => {
    const chave = montarChave({ cUF: '21', aamm: '2612', cnpj: '12345678000195', serie: 1, nNF: 15, cNF: '12345678' })
    expect(chave).toHaveLength(44)
    expect(chave.slice(20, 22)).toBe('65')
    expect(Number(chave.slice(-1))).toBe(digitoChave(chave.slice(0, 43)))
  })

  it('rateia centavos sem sobrar nem faltar', () => {
    const partes = ratear(1000, [6000, 3500])
    expect(partes.reduce((a, b) => a + b, 0)).toBe(1000)
    expect(ratear(0, [1, 2])).toEqual([0, 0])
  })

  it('traduz formas de pagamento e regime', () => {
    expect(tPagDaForma('dinheiro')).toBe('01')
    expect(tPagDaForma('Cartão de débito')).toBe('04')
    expect(tPagDaForma('credito')).toBe('03')
    expect(tPagDaForma('pix')).toBe('20')
    expect(tPagDaForma('fiado')).toBe('99')
    expect([crtDoRegime('mei'), crtDoRegime('simples'), crtDoRegime('presumido')]).toEqual([4, 1, 3])
  })

  it('aponta o que falta no emitente', () => {
    expect(pendenciasEmitente(emitente)).toEqual([])
    const falta = pendenciasEmitente({ ...emitente, inscricao_estadual: '', regime_tributario: 'real' })
    expect(falta.join(' ')).toMatch(/Inscrição estadual/)
    expect(falta.join(' ')).toMatch(/Simples/)
  })

  it('usa as URLs da SVRS para o Maranhão e permite trocar o QR por env', () => {
    const u = urlsDaUf('MA', 'homologacao', {})
    expect(u.autorizacao).toMatch(/nfce-homologacao\.svrs\.rs\.gov\.br/)
    expect(urlsDaUf('MA', 'producao', { NFCE_URL_QRCODE_PRODUCAO: 'https://x/qr' }).qrcode).toBe('https://x/qr')
    expect(() => urlsDaUf('SP', 'producao', {})).toThrow(/Maranhão/)
  })
})

describe('NFC-e: XML', () => {
  it('monta o XML com homologação, rateio de desconto/taxa e troco', () => {
    const { xml, chave, total } = montar()
    expect(total).toBe(99)
    expect(xml).toContain(`Id="NFe${chave}"`)
    expect(xml).toContain('<mod>65</mod>')
    expect(xml).toContain(`<xProd>${TEXTO_HOMOLOGACAO}</xProd>`)
    expect(xml).toContain('<xProd>Refrigerante 2L</xProd>')
    expect(xml).toContain('<vProd>95.00</vProd><vFrete>')
    expect(xml).toContain('<vDesc>5.00</vDesc><vII>')
    expect(xml).toContain('<vOutro>9.00</vOutro><vNF>99.00</vNF>')
    expect(xml).toContain('<CSOSN>500</CSOSN>')
    expect(xml).toContain('<NCM>21069090</NCM>')
    expect(xml).toContain('<tPag>01</tPag><vPag>100.00</vPag>')
    expect(xml).toContain('<vTroco>1.00</vTroco>')
    expect(xml).toContain('<CRT>1</CRT>')
  })

  it('em produção usa o nome real e inclui CPF do consumidor', () => {
    const { xml } = montar({ tpAmb: 1, cpfConsumidor: '123.456.789-09', nomeConsumidor: 'Ana' })
    expect(xml).not.toContain(TEXTO_HOMOLOGACAO)
    expect(xml).toContain('<dest><CPF>12345678909</CPF><xNome>Ana</xNome><indIEDest>9</indIEDest></dest>')
  })

  it('recusa item sem NCM quando não há padrão', () => {
    expect(() => montarNfceXml({ emitente: { ...emitente, nfce_ncm_padrao: '' }, venda, itens: [itens[1]], numero: 1, serie: 1, tpAmb: 2, cNF: '99' }))
      .toThrow(/NCM/)
  })

  it('gera QR Code v2 com hash SHA-1 do CSC e v3 sem CSC', () => {
    const chave = '2'.repeat(44)
    const v2 = montarQrCode({ chave, tpAmb: 2, urlQr: 'http://qr', cscId: '000001', csc: 'ABCDEF1234567890' })
    expect(v2).toMatch(new RegExp(`^http://qr\\?p=${chave}\\|2\\|2\\|1\\|[0-9A-F]{40}$`))
    expect(montarQrCode({ chave, tpAmb: 1, urlQr: 'http://qr', versao: 3 })).toBe(`http://qr?p=${chave}|3|1`)
    expect(() => montarQrCode({ chave, tpAmb: 1, urlQr: 'http://qr' })).toThrow(/CSC/)
  })

  it('assina infNFe com assinatura válida depois do infNFeSupl', () => {
    const material = certificadoDeTeste()
    const { xml, chave } = montar()
    const comSupl = inserirSupl(xml, infNfeSupl(`http://qr?p=${chave}|3|2`, 'www.sefaz.ma.gov.br/nfce/consulta'))
    const assinado = assinar(comSupl, { alvo: 'infNFe', pai: 'NFe' }, material)
    expect(assinado.indexOf('</infNFeSupl>')).toBeLessThan(assinado.indexOf('<Signature'))
    expect(assinado).toContain(`URI="#NFe${chave}"`)
    expect(assinado).toContain('<X509Certificate>')

    const verificador = new SignedXml({ publicCert: material.certPem })
    const sig = assinado.match(/<Signature[\s\S]*<\/Signature>/)[0]
    verificador.loadSignature(sig)
    expect(verificador.checkSignature(assinado)).toBe(true)

    const envelope = envelopeAutorizacao(assinado, '123')
    expect(envelope).toContain('<indSinc>1</indSinc>')
    expect(envelope).toContain('wsdl/NFeAutorizacao4')
  })

  it('evento de cancelamento exige justificativa de 15 caracteres', () => {
    const base = { chave: '21' + '0'.repeat(42), cnpj: emitente.cnpj, tpAmb: 2, protocolo: '121260000000001' }
    expect(() => montarEventoCancelamento({ ...base, justificativa: 'curta' })).toThrow(/15/)
    const ev = montarEventoCancelamento({ ...base, justificativa: 'Venda lançada em duplicidade', dhEvento: '2026-12-28T20:20:00-03:00' })
    expect(ev).toContain(`Id="ID110111${base.chave}01"`)
    expect(ev).toContain('<cOrgao>21</cOrgao>')
  })
})

describe('NFC-e: retorno da Sefaz', () => {
  const retorno = `<soap:Envelope><soap:Body><nfeResultMsg><retEnviNFe versao="4.00"><tpAmb>2</tpAmb><cStat>104</cStat><xMotivo>Lote processado</xMotivo>
    <protNFe versao="4.00"><infProt><tpAmb>2</tpAmb><chNFe>X</chNFe><dhRecbto>2026-12-28T20:15:05-03:00</dhRecbto><nProt>121260000000001</nProt><cStat>100</cStat><xMotivo>Autorizado o uso da NF-e</xMotivo></infProt></protNFe>
    </retEnviNFe></nfeResultMsg></soap:Body></soap:Envelope>`

  it('lê autorização', () => {
    const r = lerRetornoAutorizacao(retorno)
    expect(r).toMatchObject({ cStatLote: '104', cStat: '100', protocolo: '121260000000001', autorizada: true })
    expect(r.protNFe).toMatch(/^<protNFe/)
  })

  it('lê rejeição e duplicidade', () => {
    const rej = lerRetornoAutorizacao(retorno.replace('<cStat>100</cStat>', '<cStat>204</cStat>').replace('Autorizado o uso da NF-e', 'Duplicidade de NF-e'))
    expect(rej.autorizada).toBe(false)
    expect(rej.duplicidade).toBe(true)
  })

  it('lê evento de cancelamento', () => {
    const r = lerRetornoEvento('<retEnvEvento><cStat>128</cStat><retEvento versao="1.00"><infEvento><cStat>135</cStat><xMotivo>Evento registrado</xMotivo><nProt>2</nProt></infEvento></retEvento></retEnvEvento>')
    expect(r).toMatchObject({ ok: true, cStat: '135', protocolo: '2' })
  })

  it('junta pedidos de uma conta numa venda só', () => {
    const v = juntarVendas([
      { id: 'a', total: 50, desconto: 0, taxa_servico: 5, forma_pagamento: 'pix', venda_itens: [{ nome_produto: 'A' }] },
      { id: 'b', total: 30.1, desconto: 1, taxa_servico: 3, forma_pagamento: 'pix', venda_itens: [{ nome_produto: 'B' }] },
    ])
    expect(v).toMatchObject({ total: 80.1, desconto: 1, taxa_servico: 8, forma_pagamento: 'pix' })
    expect(v.venda_itens).toHaveLength(2)
  })
})

describe('NFC-e: DANFE', () => {
  it('lê o nfeProc e gera o cupom com chave, protocolo e aviso de teste', () => {
    const { xml, chave } = montar({ cpfConsumidor: '12345678909' })
    const comSupl = inserirSupl(xml, infNfeSupl(`http://qr?p=${chave}|3|2`, 'www.sefaz.ma.gov.br/nfce/consulta'))
    const prot = '<protNFe versao="4.00"><infProt><dhRecbto>2026-12-28T20:15:05-03:00</dhRecbto><nProt>121260000000001</nProt><cStat>100</cStat></infProt></protNFe>'
    const dados = lerNfceXml(montarNfeProc(comSupl, prot))
    expect(dados).toMatchObject({ chave, numero: '15', serie: '1', homologacao: true, protocolo: '121260000000001' })
    expect(dados.itens).toHaveLength(2)
    expect(dados.totais).toEqual({ produtos: 95, desconto: 5, outros: 9, total: 99 })
    expect(dados.pagamentos).toEqual([{ forma: 'Dinheiro', valor: 100 }])
    expect(dados.troco).toBe(1)
    expect(dados.qrcode).toBe(`http://qr?p=${chave}|3|2`)

    const html = htmlDanfeNfce(dados, { qrSvg: '<svg></svg>' })
    expect(html).toContain(formatarChave(chave))
    expect(html).toContain('HOMOLOGAÇÃO')
    expect(html).toContain('CPF/CNPJ 123.456.789-09')
    expect(html).toContain('Protocolo de autorização: 121260000000001')
  })
})
