/* ==========================================================================
   Motor de cálculo do Simulador CBS/IBS 2027 (parecer técnico Inorte,
   revisado em 27/11/2026, com a LC 239/2026).

   Funções puras, sem DOM: o mesmo código poderá rodar no back-end quando
   o sistema de clientes existir. As fórmulas são as do simulador HTML
   original; não altere sem revisar o parecer.
   ========================================================================== */

/** Parâmetros por empresa (Anexo I do parecer). */
export const EMPRESAS = [
  { id: 'jss', nome: 'JSS Serviços', reg: 'LP', iss: 0.04, cr: 0.0036, irh: 0.1020, ir27: 0.1013 },
  { id: 'u3', nome: 'Usinlok-3', reg: 'LP', iss: 0.05, cr: 0.0038, irh: 0.1081, ir27: 0.1069, exc: 0.2633 },
  { id: 'q1', nome: 'Queiroz-1', reg: 'LP', iss: 0.05, cr: 0.0076, irh: 0.0915, ir27: 0.0896 },
  { id: 'u1', nome: 'Usinlok-1', reg: 'LP', iss: 0.05, cr: 0.0182, irh: 0.1026, ir27: 0.1020 },
  { id: 'u2', nome: 'Usinlok-2', reg: 'SN', anexo: 'Anexo III', das: 0.1252, cdas: 0.0208, isd: 0.0407, efh: 0.1214, fcbs: 0.166, cr: 0.0025 },
  { id: 'q2', nome: 'Queiroz-2', reg: 'SN', anexo: 'Anexo III', das: 0.1606, cdas: 0.0250, isd: 0.0538, efh: 0.1553, fcbs: 0.156, cr: 0.0010 },
  { id: 'u4', nome: 'Usinlok-4', reg: 'SN', anexo: 'Anexo IV', das: 0.1449, cdas: 0.0348, isd: 0.05, efh: 0.1449, fcbs: 0.2402, cr: 0.0066 },
]

export const ROTULOS = {
  LP: [['iss', 'ISS'], ['cr', 'Crédito sobre compras (% fat.)'], ['irh', 'IRPJ+CSLL hoje (% fat.)'], ['ir27', 'IRPJ+CSLL 2027 (% serviço)']],
  SN: [['das', 'Simples: carga total (DAS+ISS)'], ['cdas', 'PIS/Cofins dentro do DAS (% fat.)'], ['isd', 'ISS (sai da base da CBS)'], ['efh', 'Híbrido: alíquota do DAS'], ['fcbs', 'Híbrido: fatia CBS retirada do DAS'], ['cr', 'Crédito sobre compras (% fat.)']],
}

export const ALIQ_REFERENCIA = 0.113 // TCU, 28/10/2026, pendente de resolução do Senado

const PC = 0.0365 // PIS/Cofins cumulativo
const CT = 0.0925 // crédito atual do tomador no Lucro Real
// Lucro Presumido: LC 224/2025 (acréscimo de 10% em 2026) e LC 239/2026 (20% em 2027: IRPJ desde janeiro, CSLL de março a dezembro)
const LC = { pres: 0.32, lim: 5e6, a26: 0.10, ai27: 0.20, ac27: 0.10 * 2 / 12 + 0.20 * 10 / 12, ad: 240000 }

const IRA = (R, ai, ac) => {
  const B = LC.pres * R + LC.pres * ai * Math.max(0, R - LC.lim)
  const Bc = LC.pres * R + LC.pres * ac * Math.max(0, R - LC.lim)
  return 0.15 * B + 0.10 * Math.max(0, B - LC.ad) + 0.09 * Bc
}
const SLOPE = (R, ai, ac) => {
  const B = LC.pres * R + LC.pres * ai * Math.max(0, R - LC.lim)
  return LC.pres * (1 + (R > LC.lim ? ai : 0)) * (0.15 + (B > LC.ad ? 0.10 : 0)) + 0.09 * LC.pres * (1 + (R > LC.lim ? ac : 0))
}
const CLC = LC.pres * ((LC.ai27 - LC.a26) * 0.25 + (LC.ac27 - LC.a26) * 0.09)

/**
 * Cenários de uma empresa para uma nota de valor P e alíquota de referência t.
 * rec: receita bruta anual (só Lucro Presumido); 0 usa os parâmetros da empresa.
 * Devolve { hoje, mesmo, reaj, puro?, lc?, at(Q) }.
 */
export function calc(c, P, t, rec = 0) {
  const out = { c }
  if (c.reg === 'LP') {
    const d = t * (1 - c.iss)
    let irh, alfa, beta, exc, R27 = 0
    if (rec > 0) {
      R27 = rec / (1 + d); const N = rec / P
      irh = IRA(rec, LC.a26, LC.a26) / rec; alfa = SLOPE(R27, LC.ai27, LC.ac27)
      beta = alfa * P / (1 + d) - IRA(R27, LC.ai27, LC.ac27) / N; exc = Math.max(0, R27 - LC.lim) / R27
    } else {
      const e = c.exc || 0; irh = c.irh; alfa = c.ir27 + (e > 0 ? CLC : 0); beta = e > 0 ? CLC * P * (1 - e) : 0; exc = e
    }
    out.lc = { rec, irh, alfa, beta, exc, R27 }
    const hoje = { iss: c.iss * P, pc: PC * P, ir: irh * P }
    hoje.tot = hoje.iss + hoje.pc + hoje.ir; hoje.liq = P - hoje.tot; hoje.cred = CT * P; hoje.cust = P - hoje.cred
    const at = (Q) => {
      const V = Q / (1 + d); const cbs = Q - V; const cr = c.cr * P
      const r = { Q, V, cbs, cr, cbsr: cbs - cr, iss: c.iss * V, ir: alfa * V - beta }
      r.tot = r.cbsr + r.iss + r.ir; r.liq = Q - r.tot; r.cred = cbs; r.cust = V
      return r
    }
    const Qs = (hoje.liq - c.cr * P - beta) * (1 + d) / (1 - c.iss - alfa)
    Object.assign(out, { hoje, mesmo: at(P), reaj: at(Qs), at })
  } else {
    const d = t * (1 - c.isd)
    const hoje = { das: c.das * P }; hoje.tot = hoje.das; hoje.liq = P - hoje.tot; hoje.cred = CT * P; hoje.cust = P - hoje.cred
    const puro = { das: c.das * P, tot: c.das * P, liq: P - c.das * P, cred: c.cdas * P, cust: P - c.cdas * P }
    const at = (Q) => {
      const V = Q / (1 + d); const cbs = Q - V; const cr = c.cr * P
      const r = { Q, V, cbs, cr, cbsr: cbs - cr, das: V * c.efh * (1 - c.fcbs) }
      r.tot = r.cbsr + r.das; r.liq = Q - r.tot; r.cred = cbs; r.cust = V
      return r
    }
    const Qs = (hoje.liq - c.cr * P) / (1 - (c.efh * (1 - c.fcbs) + d) / (1 + d))
    Object.assign(out, { hoje, puro, mesmo: at(P), reaj: at(Qs), at })
  }
  return out
}

/** Indicadores-resumo usados na tela e na tabela do grupo. */
export function resumo(c, P, t, rec = 0) {
  const r = calc(c, P, t, rec)
  return {
    r,
    perda: (r.hoje.liq - r.mesmo.liq) / P,
    reajuste: r.reaj.Q / P - 1,
    tomador: r.reaj.cust / r.hoje.cust - 1,
    // custo do tomador se a prestadora ficar no Simples puro (crédito só da parcela do DAS)
    tomadorPuro: r.puro ? r.puro.cust / r.hoje.cust - 1 : null,
  }
}

/* Formatação pt-BR */
export const brl = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
export const pct = (v, d = 1) => (v * 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%'
export const sgn = (v, d = 1) => (Math.abs(v) < 0.0005 ? pct(0, d) : (v > 0 ? '+' : '') + pct(v, d))
export const parseBR = (s) => parseFloat(String(s).replace(/[^\d,]/g, '').replace(',', '.'))

/** Linhas da memória do cálculo: [rótulo, hoje, mesmo preço, com reajuste, classe?]. */
export function linhasMemoria(c, r, P) {
  const topo = [
    ['Valor total da nota', P, r.mesmo.Q, r.reaj.Q],
    ['Valor do serviço (sem CBS/IBS)', P, r.mesmo.V, r.reaj.V],
  ]
  const tributos = c.reg === 'LP'
    ? [
        ['PIS/Cofins (3,65%)', r.hoje.pc, 0, 0],
        ['CBS/IBS destacados', 0, r.mesmo.cbs, r.reaj.cbs],
        ['(−) Crédito sobre compras', 0, -r.mesmo.cr, -r.reaj.cr],
        ['ISS', r.hoje.iss, r.mesmo.iss, r.reaj.iss],
        ['IRPJ + CSLL', r.hoje.ir, r.mesmo.ir, r.reaj.ir],
      ]
    : [
        ['DAS (com ISS)', r.hoje.das, r.mesmo.das, r.reaj.das],
        ['CBS/IBS destacados', 0, r.mesmo.cbs, r.reaj.cbs],
        ['(−) Crédito sobre compras', 0, -r.mesmo.cr, -r.reaj.cr],
      ]
  return topo.concat(tributos, [
    ['Total de tributos', r.hoje.tot, r.mesmo.tot, r.reaj.tot, 'tot'],
    ['Total de tributos (% da nota)', r.hoje.tot / P, r.mesmo.tot / r.mesmo.Q, r.reaj.tot / r.reaj.Q, 'pc'],
    ['Líquido do prestador', r.hoje.liq, r.mesmo.liq, r.reaj.liq, 'tot'],
    ['Crédito do tomador', r.hoje.cred, r.mesmo.cred, r.reaj.cred],
    ['Custo líquido do tomador', r.hoje.cust, r.mesmo.cust, r.reaj.cust, 'tot'],
  ])
}

/** Indicadores de uma simulação completa (inclui o reajuste negociado). */
export function indicadores({ empresa, P, t, neg = 0, rec = 0 }) {
  const recEf = empresa.reg === 'LP' ? rec : 0
  const r = calc(empresa, P, t, recEf)
  const n = r.at(P * (1 + neg))
  return {
    r, n,
    perda: (r.hoje.liq - r.mesmo.liq) / P,
    perdaValor: r.hoje.liq - r.mesmo.liq,
    reajuste: r.reaj.Q / P - 1,
    tomador: r.reaj.cust / r.hoje.cust - 1,
    negPrestador: n.liq / r.hoje.liq - 1,
    negTomador: n.cust / r.hoje.cust - 1,
  }
}
