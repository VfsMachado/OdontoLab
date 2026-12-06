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
  Info,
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

type ItemNav = { to: string; label: string; icon: typeof Users; acao: Acao }

const NAV: { grupo: string; itens: ItemNav[] }[] = [
  {
    grupo: 'Clínica',
    itens: [
      { to: '/atendimentos', label: 'Atendimentos', icon: CalendarCheck2, acao: 'agenda.ver' },
      { to: '/agenda', label: 'Agenda', icon: CalendarDays, acao: 'agenda.ver' },
      { to: '/pacientes', label: 'Pacientes', icon: Users, acao: 'paciente.ver' },
    ],
  },
  {
    grupo: 'Gestão',
    itens: [
      { to: '/usuarios', label: 'Equipe e acessos', icon: ShieldCheck, acao: 'usuario.gerenciar' },
      { to: '/especialidades', label: 'Especialidades', icon: Stethoscope, acao: 'especialidade.gerenciar' },
      { to: '/procedimentos', label: 'Procedimentos', icon: FileSpreadsheet, acao: 'procedimento.ver' },
      { to: '/auditoria', label: 'Auditoria', icon: History, acao: 'auditoria.ver' },
    ],
  },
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

  const navegacao = NAV.map((g) => ({ ...g, itens: g.itens.filter((n) => pode(usuario, n.acao)) })).filter(
    (g) => g.itens.length > 0,
  )
  const iniciais = usuario.nome
    .replace(/^(Prof(a)?\.|Dr(a)?\.)\s*/g, '')
    .split(' ')
    .filter((x) => x.length > 2)
    .slice(0, 2)
    .map((x) => x[0])
    .join('')

  return (
    <>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Logo />
          </div>
          <div>
            <h1 className="brand-title">OdontoLab</h1>
            <span className="brand-subtitle">Clínica-escola</span>
          </div>
        </div>

        {navegacao.map((g) => (
          <nav key={g.grupo} className="nav-menu" aria-label={g.grupo}>
            {navegacao.length > 1 && <span className="nav-rotulo">{g.grupo}</span>}
            {g.itens.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={({ isActive }) => `nav-item ${isActive ? 'on' : ''}`}>
                <Icon size={18} strokeWidth={1.75} className="nav-icon" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        ))}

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
                <Sun size={18} strokeWidth={1.75} className="theme-icon" />
                <span>Tema claro</span>
              </>
            ) : (
              <>
                <Moon size={18} strokeWidth={1.75} className="theme-icon" />
                <span>Tema escuro</span>
              </>
            )}
          </button>
        </div>

        <div className="user-profile-box">
          <div className="user-profile-header">
            <div className="user-avatar" aria-hidden>
              {iniciais}
            </div>
            <div className="user-info">
              <span className="user-name">{usuario.nome}</span>
              <span className="user-badge">{PERFIL_LABEL[usuario.perfil]}</span>
            </div>
          </div>

          <div className="user-escopo">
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
          <Info size={16} className="toast-icon" />
          <span>{toast}</span>
        </div>
      )}
    </>
  )
}
