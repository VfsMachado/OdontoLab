import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import {
  CalendarCheck2,
  CalendarDays,
  Users,
  UserSquare2,
  FileSpreadsheet,
  Shield,
  Sparkles,
  Moon,
  Sun,
  Activity,
} from 'lucide-react'
import { setRole } from './lib/api'
import { ROLE_LABEL } from './lib/constants'
import { toggleTheme, useStore } from './lib/store'
import type { Role } from './lib/types'
import AgendaPage from './features/agenda/AgendaPage'
import AtendimentosPage from './features/atendimentos/AtendimentosPage'
import DentistasPage from './features/dentistas/DentistasPage'
import PacienteDetalhe from './features/pacientes/PacienteDetalhe'
import PacientesPage from './features/pacientes/PacientesPage'
import ProcedimentosPage from './features/procedimentos/ProcedimentosPage'

const NAV = [
  { to: '/atendimentos', label: 'Atendimentos', icon: CalendarCheck2 },
  { to: '/agenda', label: 'Agenda Semanal', icon: CalendarDays },
  { to: '/pacientes', label: 'Pacientes', icon: Users },
  { to: '/dentistas', label: 'Dentistas', icon: UserSquare2 },
  { to: '/procedimentos', label: 'Procedimentos', icon: FileSpreadsheet },
]

export default function App() {
  const role = useStore((s) => s.role)
  const toast = useStore((s) => s.toast)
  const theme = useStore((s) => s.theme)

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
            <span className="brand-subtitle">Gestão Clínica Odontológica</span>
          </div>
        </div>

        <nav className="nav-menu">
          {NAV.map(({ to, label, icon: Icon }) => (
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
              <Shield size={16} />
            </div>
            <div className="user-info">
              <span className="user-name">Perfil Ativo</span>
              <span className="user-badge">{ROLE_LABEL[role]}</span>
            </div>
          </div>
          <div className="role-selector-wrap">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              aria-label="Perfil de acesso"
              className="role-select"
            >
              {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                <option key={r} value={r}>
                  Alternar: {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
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
          <Route path="/dentistas" element={<DentistasPage />} />
          <Route path="/procedimentos" element={<ProcedimentosPage />} />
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
