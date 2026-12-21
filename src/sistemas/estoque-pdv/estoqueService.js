// src/services/estoqueService.js
// Serviços centralizados do módulo de Estoque

import { supabase } from '../../lib/supabaseClient';

// ==================== CONSULTAS ====================

export async function buscarProdutos(organizacaoId, filtros = {}) {
  let query = supabase
    .from('produtos')
    .select('*')
    .eq('organizacao_id', organizacaoId)
    .order('nome');

  if (filtros.categoria) {
    query = query.eq('categoria', filtros.categoria);
  }
  if (filtros.marca) {
    query = query.eq('marca', filtros.marca);
  }
  if (filtros.status === 'zerado') {
    query = query.lte('estoque', 0);
  } else if (filtros.status === 'critico') {
    query = query.gt('estoque', 0).lte('estoque', 5);
  }
  if (filtros.busca) {
    query = query.or(`nome.ilike.%${filtros.busca}%,codigo.ilike.%${filtros.busca}%`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function buscarEstoqueUnidades(organizacaoId) {
  const { data, error } = await supabase
    .from('estoque_unidade')
    .select('produto_id, unidade_id, quantidade')
    .eq('organizacao_id', organizacaoId);
  
  if (error) throw error;
  return data || [];
}

export async function buscarHistoricoEstoque(organizacaoId, produtoId = null) {
  let query = supabase
    .from('historico_estoque')
    .select('*, produtos(nome, codigo)')
    .eq('organizacao_id', organizacaoId)
    .order('created_at', { ascending: false })
    .limit(100);

  if (produtoId) {
    query = query.eq('produto_id', produtoId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function buscarLotes(organizacaoId, produtoId) {
  const { data, error } = await supabase
    .from('lotes')
    .select('*')
    .eq('organizacao_id', organizacaoId)
    .eq('produto_id', produtoId)
    .order('validade', { ascending: true });
  
  if (error) throw error;
  return data || [];
}

// ==================== ESTATÍSTICAS ====================

export function calcularEstatisticas(produtos, estoquesPorProduto, isAdmin, unidadeUsuarioId, meuEstoquePorProduto) {
  let criticos = 0;
  let zerados = 0;
  let vencendo = 0;
  let valorTotal = 0;
  let valorEstoque = 0;

  produtos.forEach(p => {
    const qtd = isAdmin ? p.estoque : unidadeUsuarioId ? meuEstoquePorProduto?.[p.id] || 0 : p.estoque;
    const custo = Number(p.custo) || 0;
    const preco = Number(p.preco) || 0;
    
    valorTotal += custo * qtd;
    valorEstoque += preco * qtd;
    
    if (qtd <= 0) zerados++;
    else if (qtd <= (p.estoque_minimo || 5)) criticos++;
    
    if (p.validade) {
      const dias = Math.ceil((new Date(p.validade) - new Date()) / (1000 * 60 * 60 * 24));
      if (dias <= 30 && dias >= 0) vencendo++;
      if (dias < 0) vencendo++; // já venceu
    }
  });

  return {
    totalItens: produtos.length,
    criticos,
    zerados,
    vencendo,
    valorTotalCusto: valorTotal,
    valorTotalVenda: valorEstoque,
    margemLucro: valorEstoque - valorTotal,
  };
}

// ==================== IMPORTAÇÃO ====================

export function parsearCSV(conteudo) {
  const linhas = conteudo.split('\n').filter(l => l.trim());
  if (linhas.length < 2) throw new Error('CSV vazio ou sem dados');
  
  const cabecalho = linhas[0].split(',').map(h => h.trim().toLowerCase());
  const produtos = [];
  
  for (let i = 1; i < linhas.length; i++) {
    const valores = linhas[i].split(',');
    const produto = {};
    
    cabecalho.forEach((col, idx) => {
      produto[col] = valores[idx]?.trim() || '';
    });
    
    // Mapear colunas conhecidas
    produtos.push({
      nome: produto.nome || produto.name || produto.descricao || '',
      codigo: produto.codigo || produto.code || produto.ean || produto.barras || '',
      preco: parseFloat(produto.preco || produto.price || 0),
      custo: parseFloat(produto.custo || produto.cost || 0),
      estoque: parseInt(produto.estoque || produto.stock || produto.quantidade || 0),
      categoria: produto.categoria || produto.category || 'Geral',
      marca: produto.marca || produto.brand || '',
      unidade: produto.unidade || produto.unit || 'UN',
    });
  }
  
  return produtos.filter(p => p.nome);
}

export async function importarProdutos(organizacaoId, produtos) {
  let sucessos = 0;
  let erros = [];
  
  for (const produto of produtos) {
    try {
      const { error } = await supabase.from('produtos').insert({
        organizacao_id: organizacaoId,
        nome: produto.nome,
        codigo: produto.codigo || null,
        preco: produto.preco || 0,
        custo: produto.custo || 0,
        estoque: produto.estoque || 0,
        categoria: produto.categoria || 'Geral',
        marca: produto.marca || null,
      });
      
      if (error) throw error;
      sucessos++;
    } catch (err) {
      erros.push({ produto: produto.nome, erro: err.message });
    }
  }
  
  return { sucessos, erros };
}

// ==================== EXPORTAÇÃO ====================

export function gerarCSV(produtos, estoquesPorProduto) {
  const cabecalho = 'Nome,Código,Preço,Custo,Estoque,Categoria,Marca\n';
  const linhas = produtos.map(p => {
    const qtd = p.estoque || 0;
    return `"${p.nome}","${p.codigo || ''}",${p.preco || 0},${p.custo || 0},${qtd},"${p.categoria || ''}","${p.marca || ''}"`;
  }).join('\n');
  
  return cabecalho + linhas;
}

export function downloadCSV(conteudo, nomeArquivo) {
  const blob = new Blob([conteudo], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = nomeArquivo;
  link.click();
}

// ==================== CÓDIGO DE BARRAS ====================

export function gerarCodigoBarras() {
  // Gera EAN-13 válido
  const randomDigits = Array.from({ length: 12 }, () => Math.floor(Math.random() * 10));
  
  // Calcular dígito verificador
  let soma = 0;
  randomDigits.forEach((d, i) => {
    soma += d * (i % 2 === 0 ? 1 : 3);
  });
  const digitoVerificador = (10 - (soma % 10)) % 10;
  randomDigits.push(digitoVerificador);
  
  return randomDigits.join('');
}

// ==================== ALERTAS ====================

export function verificarAlertas(produtos, estoquesPorProduto) {
  const alertas = [];
  
  produtos.forEach(p => {
    const qtd = p.estoque || 0;
    
    // Estoque zerado
    if (qtd <= 0) {
      alertas.push({
        tipo: 'critico',
        produto: p.nome,
        mensagem: 'Estoque zerado',
        produtoId: p.id,
      });
    }
    
    // Estoque crítico
    if (qtd > 0 && qtd <= (p.estoque_minimo || 5)) {
      alertas.push({
        tipo: 'aviso',
        produto: p.nome,
        mensagem: `Estoque baixo (${qtd} un.)`,
        produtoId: p.id,
      });
    }
    
    // Validade próxima
    if (p.validade) {
      const dias = Math.ceil((new Date(p.validade) - new Date()) / (1000 * 60 * 60 * 24));
      if (dias <= 0) {
        alertas.push({
          tipo: 'critico',
          produto: p.nome,
          mensagem: 'Produto vencido',
          produtoId: p.id,
        });
      } else if (dias <= 30) {
        alertas.push({
          tipo: 'aviso',
          produto: p.nome,
          mensagem: `Vence em ${dias} dias`,
          produtoId: p.id,
        });
      }
    }
  });
  
  return alertas;
}

// ==================== RELATÓRIO CURVA ABC ====================

export function calcularCurvaABC(produtos) {
  // Ordenar por valor de venda (preço * estoque) decrescente
  const produtosComValor = produtos.map(p => ({
    ...p,
    valorVenda: (Number(p.preco) || 0) * (Number(p.estoque) || 0),
  })).sort((a, b) => b.valorVenda - a.valorVenda);
  
  const valorTotal = produtosComValor.reduce((acc, p) => acc + p.valorVenda, 0);
  
  let acumulado = 0;
  return produtosComValor.map(p => {
    acumulado += p.valorVenda;
    const percentual = valorTotal > 0 ? (acumulado / valorTotal) * 100 : 0;
    
    let classificacao = 'C';
    if (percentual <= 80) classificacao = 'A';
    else if (percentual <= 95) classificacao = 'B';
    
    return {
      ...p,
      percentualAcumulado: percentual,
      classificacao,
    };
  });
}

// ==================== GIRRO DE ESTOQUE ====================

export function calcularGiroEstoque(produtos, vendas) {
  return produtos.map(p => {
    const vendasProduto = vendas.filter(v => v.produto_id === p.id);
    const totalVendido = vendasProduto.reduce((acc, v) => acc + (Number(v.quantidade) || 0), 0);
    const estoqueMedio = Number(p.estoque) || 1;
    const giro = totalVendido / estoqueMedio;
    
    return {
      ...p,
      totalVendido,
      giroEstoque: giro,
      diasEstoque: giro > 0 ? Math.round(365 / giro) : Infinity,
    };
  });
}
