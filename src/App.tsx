import { useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import {
  CalendarCheck2,
  CalendarDays,
  FileSpreadsheet,
  History,
  KeyRound,
  LogOut,
  Moon,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Sun,
  Users,
} from 'lucide-react'
import { PERFIL_LABEL, pode } from './domain/perfis'
import type { Acao } from './domain/perfis'
import { nomesDasEspecialidades } from './domain/perfis'
import { carregarSessao, iniciarSincronizacao, sair } from './lib/servidor'
import { toggleTheme, useStore, useUsuario } from './lib/store'
import Logo from './components/Logo'
import LoginPage from './features/auth/LoginPage'
import TrocarSenhaModal from './features/auth/TrocarSenhaModal'
import AgendaPage from './features/agenda/AgendaPage'
import AtendimentosPage from './features/atendimentos/AtendimentosPage'
import AuditoriaPage from './features/auditoria/AuditoriaPage'
import EspecialidadesPage from './features/especialidades/EspecialidadesPage'
import PacienteDetalhe from './features/pacientes/PacienteDetalhe'
import PacientesPage from './features/pacientes/PacientesPage'
import ProcedimentosPage from './features/procedimentos/ProcedimentosPage'
import UsuariosPage from './features/usuarios/UsuariosPage'

const NAV: { to: string; label: string; icon: typeof Users; acao: Acao }[] = [
  { to: '/atendimentos', label: 'Atendimentos', icon: CalendarCheck2, acao: 'agenda.ver' },
  { to: '/agenda', label: 'Agenda Semanal', icon: CalendarDays, acao: 'agenda.ver' },
  { to: '/pacientes', label: 'Pacientes', icon: Users, acao: 'paciente.ver' },
  { to: '/usuarios', label: 'Equipe & Acessos', icon: ShieldCheck, acao: 'usuario.gerenciar' },
  { to: '/especialidades', label: 'Especialidades', icon: Stethoscope, acao: 'especialidade.gerenciar' },
  { to: '/procedimentos', label: 'Procedimentos', icon: FileSpreadsheet, acao: 'procedimento.ver' },
  { to: '/auditoria', label: 'Auditoria', icon: History, acao: 'auditoria.ver' },
]

export default function App() {
  const fase = useStore((s) => s.fase)

  useEffect(() => {
    void carregarSessao()
    iniciarSincronizacao()
  }, [])

  if (fase === 'carregando')
    return (
      <div className="login-wrap">
        <span className="mut">Carregando…</span>
      </div>
    )
  if (fase === 'login') return <LoginPage />
  if (fase === 'trocar-senha')
    return (
      <div className="login-wrap">
        <TrocarSenhaModal obrigatoria />
      </div>
    )
  return <Sistema />
}

function Sistema() {
  const [trocandoSenha, setTrocandoSenha] = useState(false)
  const usuario = useUsuario()
  const usuarios = useStore((s) => s.usuarios)
  const especialidades = useStore((s) => s.especialidades)
  const toast = useStore((s) => s.toast)
  const theme = useStore((s) => s.theme)

  const navegacao = NAV.filter((n) => pode(usuario, n.acao))

  return (
    <>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Logo />
          </div>
          <div>
            <h1 className="brand-title">OdontoLab</h1>
            <span className="brand-subtitle">Clínica-Escola de Odontologia</span>
          </div>
        </div>

        <nav className="nav-menu">
          {navegacao.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `nav-item ${isActive ? 'on' : ''}`}
            >
              <Icon size={18} className="nav-icon" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sp" />

        <div className="theme-toggle-wrap">
          <button
            type="button"
            className="theme-btn"
            onClick={toggleTheme}
            aria-label="Alternar tema claro e escuro"
          >
            {theme === 'dark' ? (
              <>
                <Moon size={16} className="theme-icon moon" />
                <span>Modo Escuro (Dark)</span>
              </>
            ) : (
              <>
                <Sun size={16} className="theme-icon sun" />
                <span>Modo Claro (Light)</span>
              </>
            )}
          </button>
        </div>

        <div className="user-profile-box">
          <div className="user-profile-header">
            <div className="user-avatar">
              <ShieldCheck size={16} />
            </div>
            <div className="user-info">
              <span className="user-name">{usuario.nome}</span>
              <span className="user-badge">{PERFIL_LABEL[usuario.perfil]}</span>
            </div>
          </div>

          <div className="mut" style={{ fontSize: 11, margin: '6px 0 8px' }}>
            {usuario.perfil === 'ALUNO' || usuario.perfil === 'PROFESSOR'
              ? `Escopo: ${nomesDasEspecialidades(usuario, especialidades)}`
              : 'Acesso a todas as especialidades'}
            {usuario.perfil === 'ALUNO' && usuario.supervisorId
              ? ` · Supervisor: ${usuarios.find((u) => u.id === usuario.supervisorId)?.nome.split(' ').slice(-1)[0] ?? '—'}`
              : ''}
          </div>

          <div className="session-actions">
            <button type="button" onClick={() => setTrocandoSenha(true)}>
              <KeyRound size={14} /> Senha
            </button>
            <button type="button" onClick={() => void sair()}>
              <LogOut size={14} /> Sair
            </button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <Routes>
          <Route path="/" element={<Navigate to="/atendimentos" replace />} />
          <Route path="/atendimentos" element={<AtendimentosPage />} />
          <Route path="/agenda" element={<AgendaPage />} />
          <Route path="/pacientes" element={<PacientesPage />} />
          <Route path="/pacientes/:id" element={<PacienteDetalhe />} />
          <Route path="/usuarios" element={<UsuariosPage />} />
          <Route path="/especialidades" element={<EspecialidadesPage />} />
          <Route path="/procedimentos" element={<ProcedimentosPage />} />
          <Route path="/auditoria" element={<AuditoriaPage />} />
          <Route path="*" element={<Navigate to="/atendimentos" replace />} />
        </Routes>
      </main>

      {trocandoSenha && <TrocarSenhaModal onClose={() => setTrocandoSenha(false)} />}

      {toast && (
        <div id="toast" role="status">
          <Sparkles size={16} className="toast-icon" />
          <span>{toast}</span>
        </div>
      )}
    </>
  )
}
