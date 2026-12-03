import { useEffect, useMemo, useState } from 'react'
import { ROTULOS, ALIQ_REFERENCIA, calc, resumo, linhasMemoria, brl, pct, sgn, parseBR } from '../lib/cbs.js'

const GRUPOS = [['LP', 'Lucro Presumido'], ['SN', 'Simples Nacional · híbrido']]
const VALORES = [[100000, '100 mil'], [500000, '500 mil'], [1000000, '1 milhão'], [5000000, '5 milhões']]
const RECEITAS = [[4e6, '4 mi'], [6e6, '6 mi'], [10e6, '10 mi'], [20e6, '20 mi']]
const SENS = [2e6, 4e6, 5e6, 6e6, 8e6, 10e6, 15e6, 20e6, 30e6, 50e6, 78e6]
const fmtNum = (v) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const semGrupo = ({ grupo, ...e }) => e // eslint-disable-line no-unused-vars

/* Campo de valor em reais: edita livre, aplica ao sair ou com Enter. */
function CampoReais({ id, valor, onChange, placeholder }) {
  const [txt, setTxt] = useState(valor > 0 ? fmtNum(valor) : '')
  useEffect(() => { setTxt(valor > 0 ? fmtNum(valor) : '') }, [valor])
  const aplicar = () => { const v = parseBR(txt); onChange(isNaN(v) ? 0 : v) }
  return (
    <div className="sim-money">
      <span>R$</span>
      <input id={id} inputMode="decimal" value={txt} placeholder={placeholder}
        onChange={(e) => setTxt(e.target.value)} onBlur={aplicar}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
    </div>
  )
}

function CampoParametro({ id, valor, onChange }) {
  const [txt, setTxt] = useState(fmtNum(valor * 100))
  useEffect(() => { setTxt(fmtNum(valor * 100)) }, [valor])
  const aplicar = () => {
    const v = parseFloat(txt.replace(/\./g, '').replace(',', '.'))
    if (!isNaN(v) && v >= 0 && v < 100) onChange(v / 100); else setTxt(fmtNum(valor * 100))
  }
  return (
    <div className="sim-money sim-pct">
      <input id={id} inputMode="decimal" value={txt} onChange={(e) => setTxt(e.target.value)} onBlur={aplicar}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
      <span>%</span>
    </div>
  )
}

/* Linha de cenário: rótulo, valor, variação e barra proporcional. */
export function Cenario({ rotulo, valor, max, base, tipo, carga, destaque }) {
  const d = base ? (valor - base) / base : null
  // prestador: menos é pior; tomador: mais é pior
  const ruim = d !== null && (tipo === 'p' ? d < -0.0005 : d > 0.0005)
  return (
    <div className={`sim-row${destaque ? ' is-neg' : ''}`}>
      <div className="sim-row-top">
        <span className="sim-row-label">{rotulo}</span>
        <span className="sim-row-val">
          {brl(valor)}
          {d !== null && <em className={ruim ? 'neg' : 'pos'}>{sgn(d)}</em>}
        </span>
      </div>
      <div className="sim-track"><i className={tipo} style={{ width: `${Math.max(2, Math.min(100, (valor / max) * 100))}%` }} /></div>
      {carga && <span className="sim-row-note">{carga}</span>}
    </div>
  )
}

export function TabelaMemoria({ c, r, P }) {
  return (
    <div className="sim-table">
      <table>
        <thead><tr><th>{c.nome}</th><th>Hoje (2026)</th><th>2027 · mesmo preço</th><th>2027 · com reajuste</th></tr></thead>
        <tbody>
          {linhasMemoria(c, r, P).map(([l, ...vals]) => {
            const cls = vals[3] || ''
            return (
              <tr key={l} className={cls}>
                <td>{l}</td>
                {vals.slice(0, 3).map((v, i) => <td key={i}>{cls === 'pc' ? pct(v) : Math.abs(v) < 0.005 ? '–' : brl(v)}</td>)}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/**
 * Simulador completo (controles + resultados).
 * - empresas: lista com os parâmetros de partida (do Anexo I ou do banco).
 * - grupo: nome exibido na tabela comparativa.
 * - usarHash: sincroniza a empresa escolhida com o #hash da URL.
 * - acao(simulacao): conteúdo extra no cartão de destaque (ex.: botão "Solicitar relatório").
 */
export default function SimuladorCore({ empresas: base, grupo, usarHash = false, acao }) {
  const [empresas, setEmpresas] = useState(() => base.map((e) => ({ ...e })))
  const [sel, setSel] = useState(() => {
    const h = usarHash ? window.location.hash.slice(1) : ''
    return base.some((e) => e.id === h) ? h : base[0].id
  })
  const [P, setP] = useState(100000)
  const [t, setT] = useState(ALIQ_REFERENCIA)
  const [neg, setNeg] = useState(0)
  const [rec, setRec] = useState(0)

  useEffect(() => { if (usarHash) window.history.replaceState(null, '', `#${sel}`) }, [sel, usarHash])

  const c = empresas.find((e) => e.id === sel)
  const original = base.find((b) => b.id === sel)
  const isLP = c.reg === 'LP'
  const recEf = isLP ? rec : 0
  const r = useMemo(() => calc(c, P, t, recEf), [c, P, t, recEf])
  const perda = r.hoje.liq - r.mesmo.liq
  const rj = r.reaj.Q / P - 1
  const vt = r.reaj.cust / r.hoje.cust - 1
  const Qn = P * (1 + neg)
  const n = r.at(Qn)
  const dp = n.liq / r.hoje.liq - 1
  const dt = n.cust / r.hoje.cust - 1
  const preservada = dp >= -0.0005

  const setParam = (k, v) => setEmpresas((arr) => arr.map((e) => (e.id === sel ? { ...e, [k]: v } : e)))
  const restaurar = () => setEmpresas((arr) => arr.map((e) => (e.id === sel ? { ...original } : e)))
  const alterada = JSON.stringify(c) !== JSON.stringify(original)

  const maxP = Math.max(r.hoje.liq, r.mesmo.liq, r.reaj.liq, n.liq) * 1.04
  const custos = [r.hoje.cust, r.mesmo.cust, n.cust, r.reaj.cust].concat(r.puro ? [r.puro.cust] : [])
  const maxT = Math.max(...custos) * 1.04
  const carga = (tot, q) => `Tributos: ${pct(tot / q)} da nota`
  const regimes = GRUPOS.filter(([g]) => empresas.some((e) => e.reg === g))
  const lista = empresas.length > 1 ? empresas.map((e) => ({ e, ...resumo(e, P, t) })) : null

  return (
    <div className="wrap sim-grid">
      {/* ---------------- Controles ---------------- */}
      <aside className="sim-controls card" aria-label="Controles da simulação">
        <div className="sim-field">
          <span className="sim-k">Empresa prestadora</span>
          {regimes.map(([g, titulo]) => (
            <div key={g} className="sim-group" role="radiogroup" aria-label={titulo}>
              <span className="sim-group-t">{titulo}</span>
              {empresas.filter((e) => e.reg === g).map((e) => (
                <button key={e.id} type="button" role="radio" aria-checked={e.id === sel}
                  className={`sim-co${e.id === sel ? ' on' : ''}`} onClick={() => setSel(e.id)}>
                  <span>{e.nome}</span>
                  <small>{e.reg === 'LP' ? 'Presumido' : e.anexo}</small>
                </button>
              ))}
            </div>
          ))}
        </div>

        <div className="sim-field">
          <label className="sim-k" htmlFor="sim-valor">Valor da nota hoje</label>
          <CampoReais id="sim-valor" valor={P} onChange={(v) => setP(v > 0 ? v : P)} />
          <div className="sim-quick">
            {VALORES.map(([v, l]) => (
              <button key={v} type="button" className={P === v ? 'on' : ''} onClick={() => setP(v)}>{l}</button>
            ))}
          </div>
        </div>

        <div className="sim-field">
          <label className="sim-k" htmlFor="sim-aliq">Alíquota de referência da CBS</label>
          <div className="sim-range">
            <input type="range" id="sim-aliq" min="8" max="14" step="0.05" value={t * 100}
              onChange={(e) => setT(+e.target.value / 100)} />
            <output htmlFor="sim-aliq">{pct(t, 2)}</output>
          </div>
          <p className="sim-note">TCU: 11,3% (28/10/2026), pendente de resolução do Senado. Em 2027 a CBS é a referência menos 0,1 p.p. e o IBS é 0,1%; a nota leva a referência cheia.</p>
        </div>

        {isLP && (
          <div className="sim-field">
            <label className="sim-k" htmlFor="sim-rec">Receita bruta anual <span>(opcional)</span></label>
            <CampoReais id="sim-rec" valor={rec} onChange={(v) => setRec(v > 0 ? v : 0)} placeholder="Em branco: dados da empresa" />
            <div className="sim-quick">
              {RECEITAS.map(([v, l]) => (
                <button key={v} type="button" className={rec === v ? 'on' : ''} onClick={() => setRec(v)}>{l}</button>
              ))}
              {rec > 0 && <button type="button" onClick={() => setRec(0)}>Limpar</button>}
            </div>
            <p className="sim-note">
              {rec > 0
                ? `Receita 2027 sem CBS/IBS: ${brl(r.lc.R27)}. ${pct(r.lc.exc)} acima de R$ 5 mi. IRPJ+CSLL hoje ${pct(r.lc.irh, 2)} do faturamento; em 2027 ${pct(r.mesmo.ir / r.mesmo.V, 2)} do serviço.`
                : `Usando os dados da empresa (${pct(r.lc.exc)} da receita acima de R$ 5 mi). Acréscimo de 20% na presunção sobre o excedente (LC 239/2026): IRPJ desde janeiro, CSLL a partir de março de 2027.`}
            </p>
          </div>
        )}

        <details className="sim-adv">
          <summary>Parâmetros da {c.nome}{alterada && <b> · alterados</b>}</summary>
          <div className="sim-params">
            {ROTULOS[c.reg].map(([k, l]) => (
              <label key={k} htmlFor={`sim-p-${c.id}-${k}`}>
                <span>{l}</span>
                <CampoParametro id={`sim-p-${c.id}-${k}`} valor={c[k]} onChange={(v) => setParam(k, v)} />
              </label>
            ))}
          </div>
          <button type="button" className="btn sm btn-ghost" onClick={restaurar} disabled={!alterada}>Restaurar parâmetros originais</button>
        </details>
      </aside>

      {/* ---------------- Resultado ---------------- */}
      <div className="sim-out" aria-live="polite">
        <section className="card sim-lead">
          <p className="eyebrow">{c.nome} · {isLP ? 'Lucro Presumido' : `Simples híbrido, ${c.anexo}`}</p>
          <p className="sim-headline">
            Mantendo o preço, a {c.nome} fica com <b>{pct(perda / P)}</b> a menos da nota.
            Para preservar o líquido, a nota precisa subir <b>{sgn(rj)}</b>.
          </p>
          <dl className="sim-figs">
            <div><dt>Perda com preço mantido</dt><dd>{pct(perda / P)}</dd><span>{brl(perda)} a menos por nota</span></div>
            <div><dt>Reajuste necessário</dt><dd>{sgn(rj)}</dd><span>Nota de {brl(P)} para {brl(r.reaj.Q)}</span></div>
            <div><dt>Crédito do tomador</dt><dd>{pct(r.mesmo.cred / P)}</dd><span>Hoje 9,25% de PIS/Cofins{r.puro ? ` · Simples puro ${pct(c.cdas)}` : ''}</span></div>
            <div><dt>Custo do tomador com reajuste</dt><dd>{sgn(vt)}</dd><span>{brl(r.hoje.cust)} para {brl(r.reaj.cust)}</span></div>
          </dl>
          {acao && <div className="sim-acao">{acao({ empresa: semGrupo(c), P, t, neg, rec: recEf, alterada })}</div>}
        </section>

        <section className="card dark sim-neg">
          <div className="sim-neg-in">
            <label className="sim-k" htmlFor="sim-neg">Reajuste negociado com o tomador</label>
            <div className="sim-range">
              <input type="range" id="sim-neg" min="0" max="12" step="0.1" value={neg * 100}
                onChange={(e) => setNeg(+e.target.value / 100)} />
              <output htmlFor="sim-neg">{pct(neg)}</output>
            </div>
            <p className="sim-note">Arraste durante a reunião para testar uma proposta.</p>
          </div>
          <dl className="sim-neg-figs">
            <div><dt>Nova nota</dt><dd>{brl(Qn)}</dd></div>
            <div><dt>Líquido do prestador</dt><dd className={preservada ? 'pos' : 'neg'}>{sgn(dp)}</dd></div>
            <div><dt>Custo do tomador</dt><dd>{sgn(dt)}</dd></div>
          </dl>
          <p className={`sim-status ${preservada ? 'pos' : 'neg'}`}>
            {preservada ? 'Margem preservada.' : `Faltam ${brl(r.hoje.liq - n.liq)} por nota para manter o líquido de hoje.`}
          </p>
        </section>

        <div className="sim-compare">
          <section className="card">
            <p className="eyebrow">Prestador</p>
            <h2 className="h4 sim-h">Quanto sobra depois dos tributos</h2>
            <Cenario rotulo="Hoje (2026)" valor={r.hoje.liq} max={maxP} tipo="p" carga={carga(r.hoje.tot, P)} />
            <Cenario rotulo="2027 · mesmo preço" valor={r.mesmo.liq} max={maxP} base={r.hoje.liq} tipo="p" carga={carga(r.mesmo.tot, r.mesmo.Q)} />
            <Cenario rotulo={`2027 · negociado (${pct(neg)})`} valor={n.liq} max={maxP} base={r.hoje.liq} tipo="p" carga={carga(n.tot, n.Q)} destaque />
            <Cenario rotulo={`2027 · reajuste de ${pct(rj)}`} valor={r.reaj.liq} max={maxP} base={r.hoje.liq} tipo="p" carga={carga(r.reaj.tot, r.reaj.Q)} />
          </section>
          <section className="card">
            <p className="eyebrow">Tomador no Lucro Real</p>
            <h2 className="h4 sim-h">Custo líquido depois do crédito</h2>
            <Cenario rotulo="Hoje (2026)" valor={r.hoje.cust} max={maxT} tipo="t" />
            <Cenario rotulo="2027 · mesmo preço" valor={r.mesmo.cust} max={maxT} base={r.hoje.cust} tipo="t" />
            <Cenario rotulo={`2027 · negociado (${pct(neg)})`} valor={n.cust} max={maxT} base={r.hoje.cust} tipo="t" destaque />
            <Cenario rotulo={`2027 · reajuste de ${pct(rj)}`} valor={r.reaj.cust} max={maxT} base={r.hoje.cust} tipo="t" />
            {r.puro && <Cenario rotulo="2027 · se ficar no Simples puro" valor={r.puro.cust} max={maxT} base={r.hoje.cust} tipo="t" />}
          </section>
        </div>

        <section className="card sim-table-card">
          <p className="eyebrow">Memória do cálculo</p>
          <TabelaMemoria c={c} r={r} P={P} />
        </section>

        {isLP && (
          <section className="card sim-table-card">
            <p className="eyebrow">Lucro Presumido · LC 224/2025 e LC 239/2026</p>
            <h2 className="h4 sim-h">Reajuste necessário conforme a receita anual</h2>
            <div className="sim-table">
              <table>
                <thead><tr><th>Receita anual hoje</th><th>Excedente em 2027</th><th>IRPJ+CSLL hoje</th><th>Perda c/ preço mantido</th><th>Reajuste necessário</th></tr></thead>
                <tbody>
                  {SENS.map((R) => {
                    const s = calc(c, P, t, R)
                    return (
                      <tr key={R} className={rec > 0 && Math.abs(rec - R) < 1 ? 'sel' : ''}>
                        <td>{(R / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi</td>
                        <td>{pct(s.lc.exc)}</td>
                        <td>{pct(s.lc.irh, 2)}</td>
                        <td>{pct((s.hoje.liq - s.mesmo.liq) / P)}</td>
                        <td><b>{sgn(s.reaj.Q / P - 1)}</b></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {lista && (
          <section className="card sim-table-card">
            {grupo && <p className="eyebrow">{grupo}</p>}
            <h2 className="h4 sim-h">Todas as empresas com a alíquota de {pct(t, 2)}</h2>
            <div className="sim-table click">
              <table>
                <thead><tr><th>Empresa</th><th>Regime 2027</th><th>Perda c/ preço mantido</th><th>Reajuste necessário</th><th>Tomador c/ reajuste</th><th>Tomador se Simples puro</th></tr></thead>
                <tbody>
                  {lista.map((g) => (
                    <tr key={g.e.id} className={g.e.id === sel ? 'sel' : ''} onClick={() => setSel(g.e.id)}>
                      <td>{g.e.nome}</td>
                      <td>{g.e.reg === 'LP' ? 'Lucro Presumido' : `Simples híbrido · ${g.e.anexo}`}</td>
                      <td>{pct(g.perda)}</td>
                      <td><b>{sgn(g.reajuste)}</b></td>
                      <td>{sgn(g.tomador)}</td>
                      <td>{g.tomadorPuro === null ? '–' : sgn(g.tomadorPuro)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <p className="sim-foot">
          {NOTA_TECNICA}
          <br />Responsável técnico: Jeremias Souza Pereira, Contador, CRC-BA 036960/O-4.
        </p>
      </div>
    </div>
  )
}

export const NOTA_TECNICA = 'Estimativa técnica. Tomador no Lucro Real não cumulativo: hoje credita 9,25% de PIS/Cofins sobre o serviço como insumo; em 2027, a CBS/IBS destacada, nas condições do art. 47 da LC 214/2025. Lucro Presumido: PIS/Cofins de 3,65%, ISS e IRPJ/CSLL com o acréscimo na presunção sobre a receita acima de R$ 5 milhões (10% em 2026, LC 224/2025; 20% em 2027, LC 239/2026). Simples Nacional: alíquotas efetivas do Anexo III ou do Anexo IV (com ISS retido) conforme o PGDAS-D de 2026. INSS patronal e retenções fora do cálculo.'
