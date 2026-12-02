import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import './index.css'
import './app/app.css'
import Home from './pages/Home.jsx'
import Servicos from './pages/Servicos.jsx'
import Sobre from './pages/Sobre.jsx'
import Automacao from './pages/Automacao.jsx'
import Contato from './pages/Contato.jsx'
import Simulador from './pages/Simulador.jsx'
import { AuthProvider, Protegida } from './lib/auth.jsx'
import Entrar from './app/Entrar.jsx'
import TrocarSenha from './app/TrocarSenha.jsx'
import Simulacao from './app/Simulacao.jsx'
import Relatorios from './app/Relatorios.jsx'
import Relatorio from './app/Relatorio.jsx'
import AdminPedidos from './app/AdminPedidos.jsx'
import AdminClientes from './app/AdminClientes.jsx'
import Publico from './app/Publico.jsx'

function ScrollToTop() {
  const { pathname } = useLocation()
  React.useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/servicos" element={<Servicos />} />
          <Route path="/automacao" element={<Automacao />} />
          <Route path="/sobre" element={<Sobre />} />
          <Route path="/contato" element={<Contato />} />
          {/* Fora do menu de propósito: dados de clientes, sem indexação. */}
          <Route path="/simulador" element={<Simulador />} />

          {/* Área logada */}
          <Route path="/entrar" element={<Entrar />} />
          <Route path="/app" element={<Protegida><Simulacao /></Protegida>} />
          <Route path="/app/senha" element={<Protegida><TrocarSenha /></Protegida>} />
          <Route path="/app/relatorios" element={<Protegida><Relatorios /></Protegida>} />
          <Route path="/app/relatorios/:id" element={<Protegida><Relatorio /></Protegida>} />
          <Route path="/admin" element={<Protegida papel="admin"><AdminPedidos /></Protegida>} />
          <Route path="/admin/pedidos/:id" element={<Protegida papel="admin"><Relatorio /></Protegida>} />
          <Route path="/admin/clientes" element={<Protegida papel="admin"><AdminClientes /></Protegida>} />

          {/* Relatório aprovado aberto por link, sem login */}
          <Route path="/r/:token" element={<Publico />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
)
