import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import {
  CalendarCheck2,
  CalendarDays,
  FileSpreadsheet,
  History,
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
import { trocarUsuario } from './lib/api'
import { toggleTheme, useStore, useUsuario } from './lib/store'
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
  const usuario = useUsuario()
  const usuarios = useStore((s) => s.usuarios)
  const especialidades = useStore((s) => s.especialidades)
  const toast = useStore((s) => s.toast)
  const theme = useStore((s) => s.theme)

  const navegacao = NAV.filter((n) => pode(usuario, n.acao))
  const ativos = usuarios.filter((u) => u.ativo)

  return (
    <>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="logo-svg">
              <path d="M12 2C6.5 2 4 6.5 4 11c0 3.5 1.5 6 3 8 1 1.5 1.5 3 2.5 3s1.5-2 2.5-2 1.5 2 2.5 2 1.5-1.5 2.5-3c1.5-2 3-4.5 3-8 0-4.5-2.5-9-8-9z" />
              <path d="M9 10a3 3 0 0 0 6 0" />
            </svg>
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

          <div className="role-selector-wrap">
            <select
              value={usuario.id}
              onChange={(e) => trocarUsuario(Number(e.target.value))}
              aria-label="Trocar usuário da demonstração"
            >
              {ativos.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nome} · {PERFIL_LABEL[u.perfil]}
                </option>
              ))}
            </select>
          </div>
          <span className="mut" style={{ fontSize: 10, display: 'block', marginTop: 6 }}>
            Seletor de sessão (demo) — no backend vira login autenticado.
          </span>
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

      {toast && (
        <div id="toast" role="status">
          <Sparkles size={16} className="toast-icon" />
          <span>{toast}</span>
        </div>
      )}
    </>
  )
}
