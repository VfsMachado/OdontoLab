import { useEffect, useState } from 'react'
import { Eye, EyeOff, KeyRound, LogIn, Moon, Sun } from 'lucide-react'
import { PERFIL_LABEL } from '../../domain/perfis'
import { buscarConfigLogin, entrar } from '../../lib/servidor'
import type { ConfigLogin } from '../../lib/servidor'
import { toggleTheme, useStore } from '../../lib/store'
import Logo, { NomeMarca } from '../../components/Logo'

export default function LoginPage() {
  const aviso = useStore((s) => s.aviso)
  const theme = useStore((s) => s.theme)
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [ver, setVer] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [config, setConfig] = useState<ConfigLogin | null>(null)

  useEffect(() => {
    buscarConfigLogin().then(setConfig).catch(() => setConfig(null))
  }, [])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (enviando) return
    setEnviando(true)
    setErro(null)
    const msg = await entrar(email.trim(), senha)
    setEnviando(false)
    if (msg) {
      setErro(msg)
      setSenha('')
    }
  }

  return (
    <div className="login-wrap">
      <button type="button" className="login-theme" onClick={toggleTheme} aria-label="Alternar tema">
        {theme === 'dark' ? <Moon size={16} /> : <Sun size={16} />}
      </button>

      <form className="login-card" onSubmit={onSubmit} noValidate>
        <div className="login-brand">
          <Logo />
          <div>
            <h1>
              <NomeMarca />
            </h1>
            <span>Sistema de gestão para clínicas odontológicas escola</span>
          </div>
        </div>

        <div>
          <h2 className="login-title">Entrar no sistema</h2>
          <p className="mut" style={{ margin: '4px 0 0' }}>Use seu e-mail institucional e senha.</p>
        </div>

        {(erro || aviso) && (
          <div className="login-alert" role="alert">
            {erro || aviso}
          </div>
        )}

        <label className="login-field">
          <span>E-mail</span>
          <input
            type="email"
            autoComplete="username"
            autoFocus
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nome@instituicao.edu.br"
          />
        </label>

        <label className="login-field">
          <span>Senha</span>
          <div className="login-pass">
            <input
              type={ver ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="••••••••"
            />
            <button
              type="button"
              className="login-eye"
              onClick={() => setVer((v) => !v)}
              aria-label={ver ? 'Ocultar senha' : 'Mostrar senha'}
            >
              {ver ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </label>

        <button className="p login-submit" type="submit" disabled={enviando || !email || !senha}>
          <LogIn size={16} /> {enviando ? 'Entrando…' : 'Entrar'}
        </button>

        <p className="mut" style={{ fontSize: 12, margin: 0, textAlign: 'center' }}>
          Esqueceu a senha? Peça à coordenação para redefinir.
        </p>

        {config?.demo && config.contas.length > 0 && (
          <details className="login-demo">
            <summary>
              <KeyRound size={14} /> Contas de demonstração (senha: <code>{config.senhaDemo}</code>)
            </summary>
            <div className="login-demo-list">
              {config.contas.map((c) => (
                <button
                  key={c.email}
                  type="button"
                  className="sm"
                  onClick={() => {
                    setEmail(c.email)
                    setSenha(config.senhaDemo ?? '')
                    setErro(null)
                  }}
                >
                  <b>{c.nome}</b>
                  <span className="mut">{PERFIL_LABEL[c.perfil]}</span>
                </button>
              ))}
            </div>
          </details>
        )}
      </form>
    </div>
  )
}
