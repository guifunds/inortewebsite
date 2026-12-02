import { useEffect } from 'react'
import Header from '../components/Header.jsx'
import Footer from '../components/Footer.jsx'
import SimuladorCore from '../components/SimuladorCore.jsx'
import { PageHero, Pill } from '../components/System.jsx'
import { useReveal } from '../lib/useReveal.js'
import { EMPRESAS } from '../lib/cbs.js'

/* Página aberta usada até a área do cliente ficar pronta (fora do menu e dos buscadores). */
export default function Simulador() {
  useReveal()
  useEffect(() => {
    const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex, nofollow'
    document.head.appendChild(m)
    const titulo = document.title; document.title = 'Simulador CBS/IBS 2027 — Inorte'
    return () => { m.remove(); document.title = titulo }
  }, [])

  return (
    <>
      <Header />
      <PageHero
        eyebrow="Reforma Tributária · Parecer técnico"
        title="Simulador CBS/IBS 2027"
        lead="Quanto a troca de PIS/Cofins por CBS e IBS muda o líquido de cada empresa do Grupo Usinlok e Queiroz, e qual reajuste mantém a margem sem pesar no tomador do Lucro Real."
        aside={
          <div className="pills-row">
            <Pill>Parecer revisado em 27/11/2026</Pill>
            <Pill>LC 214/2025 · LC 239/2026</Pill>
            <Pill>Alíquota TCU: 11,3%</Pill>
          </div>
        }
      />
      <main className="section sim">
        <SimuladorCore empresas={EMPRESAS} grupo="Grupo Usinlok e Queiroz" usarHash />
      </main>
      <Footer ctaTitle="Quer rever os números com a nossa equipe?" ctaText="Marcamos uma conversa para ajustar os parâmetros à realidade da sua empresa e preparar a negociação com os tomadores." />
    </>
  )
}
