import { Arrow } from '../components/System.jsx'
import { TabelaMemoria, NOTA_TECNICA } from '../components/SimuladorCore.jsx'
import { ROTULOS, brl, pct, sgn, indicadores } from '../lib/cbs.js'
import { dataBR } from './ui.jsx'

/**
 * Documento do relatório (tela, PDF e link público). Recalcula a partir da
 * "fotografia" guardada no pedido, então mostra sempre o que foi analisado.
 */
export default function RelatorioDoc({ p }) {
  const { empresa: c, P, t, neg, rec } = p.simulacao
  const { r, n, perda, perdaValor, reajuste, tomador, negPrestador, negTomador } = indicadores(p.simulacao)
  const aprovado = p.status === 'aprovado'
  const isLP = c.reg === 'LP'

  const cenarios = [
    ['Hoje (2026)', P, r.hoje.tot / P, r.hoje.liq, r.hoje.cust, null],
    ['2027 · mesmo preço', r.mesmo.Q, r.mesmo.tot / r.mesmo.Q, r.mesmo.liq, r.mesmo.cust, [r.mesmo.liq / r.hoje.liq - 1, r.mesmo.cust / r.hoje.cust - 1]],
    ...(neg > 0 ? [[`2027 · reajuste negociado (${pct(neg)})`, n.Q, n.tot / n.Q, n.liq, n.cust, [negPrestador, negTomador]]] : []),
    [`2027 · reajuste necessário (${sgn(reajuste)})`, r.reaj.Q, r.reaj.tot / r.reaj.Q, r.reaj.liq, r.reaj.cust, [r.reaj.liq / r.hoje.liq - 1, tomador]],
  ]

  return (
    <article className={`doc${aprovado ? '' : ' previa'}`}>
      {!aprovado && <div className="doc-marca" aria-hidden="true">Prévia · não aprovada</div>}

      <header className="doc-head">
        <div className="doc-brand">
          <Arrow size={26} color="#0a5bd6" />
          <div>
            <strong>INORTE</strong>
            <span>Consultoria Contábil e Gestão Empresarial</span>
          </div>
        </div>
        <dl className="doc-meta">
          <div><dt>Relatório</dt><dd>{p.codigo}</dd></div>
          <div><dt>{aprovado ? 'Aprovado em' : 'Solicitado em'}</dt><dd>{dataBR(aprovado ? p.decididoEm : p.criadoEm, false)}</dd></div>
        </dl>
      </header>

      <div className="doc-title">
        <p className="doc-eyebrow">Reforma Tributária · Simulação CBS/IBS 2027</p>
        <h1>{c.nome}</h1>
        <p>{isLP ? 'Lucro Presumido' : `Simples Nacional, regime híbrido · ${c.anexo}`}{p.destinatario && <> · Preparado para {p.destinatario}</>}</p>
      </div>

      <p className="doc-lead">
        Mantendo o preço atual, a {c.nome} fica com <b>{pct(perda)}</b> a menos do valor da nota ({brl(perdaValor)} por nota de {brl(P)}).
        Para preservar o mesmo líquido de hoje, a nota precisa subir <b>{sgn(reajuste)}</b>. Com esse reajuste, o custo líquido do tomador
        varia <b>{sgn(tomador)}</b>, porque ele passa a se creditar da CBS/IBS destacada.
      </p>

      <section className="doc-sec">
        <h2>Premissas</h2>
        <dl className="doc-grid">
          <div><dt>Valor da nota hoje</dt><dd>{brl(P)}</dd></div>
          <div><dt>Alíquota de referência</dt><dd>{pct(t, 2)}</dd></div>
          <div><dt>Reajuste negociado</dt><dd>{neg > 0 ? pct(neg) : 'Não informado'}</dd></div>
          {isLP && <div><dt>Receita bruta anual</dt><dd>{rec > 0 ? brl(rec) : 'Dados da empresa'}</dd></div>}
          {ROTULOS[c.reg].map(([k, l]) => <div key={k}><dt>{l}</dt><dd>{pct(c[k], 2)}</dd></div>)}
        </dl>
      </section>

      <section className="doc-sec">
        <h2>Cenários</h2>
        <table className="doc-table">
          <thead><tr><th>Cenário</th><th>Valor da nota</th><th>Tributos</th><th>Líquido do prestador</th><th>Custo do tomador</th></tr></thead>
          <tbody>
            {cenarios.map(([l, q, carga, liq, cust, d]) => (
              <tr key={l}>
                <td>{l}</td>
                <td>{brl(q)}</td>
                <td>{pct(carga)}</td>
                <td>{brl(liq)}{d && <small>{sgn(d[0])}</small>}</td>
                <td>{brl(cust)}{d && <small>{sgn(d[1])}</small>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="doc-sec">
        <h2>Memória do cálculo</h2>
        <TabelaMemoria c={c} r={r} P={P} />
      </section>

      {aprovado && p.parecer && (
        <section className="doc-sec doc-parecer">
          <h2>Observação da Inorte</h2>
          <p>{p.parecer}</p>
        </section>
      )}

      <footer className="doc-foot">
        <p>{NOTA_TECNICA}</p>
        <div className="doc-assina">
          <div>
            <strong>Jeremias Souza Pereira</strong>
            <span>Contador · CRC-BA 036960/O-4</span>
            <span>Responsável técnico</span>
          </div>
          <div>
            {aprovado
              ? <><strong>Análise aprovada</strong><span>{p.decididoPor} · {dataBR(p.decididoEm)}</span></>
              : <><strong>Aguardando análise</strong><span>Este documento ainda não foi liberado pela Inorte.</span></>}
          </div>
        </div>
      </footer>
    </article>
  )
}
