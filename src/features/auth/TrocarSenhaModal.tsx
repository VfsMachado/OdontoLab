import { useEffect, useState } from 'react'
import { KeyRound, LogOut, X } from 'lucide-react'
import { SENHA_MIN } from '../../lib/acoes'
import { sair, trocarSenha } from '../../lib/servidor'

interface Props {
  /** Senha provisória: o usuário não pode fechar sem trocar (só sair). */
  obrigatoria?: boolean
  onClose?: () => void
}

export default function TrocarSenhaModal({ obrigatoria, onClose }: Props) {
  const [atual, setAtual] = useState('')
  const [nova, setNova] = useState('')
  const [confirma, setConfirma] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (obrigatoria || !onClose) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [obrigatoria, onClose])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErro(null)
    if (nova.length < SENHA_MIN) return setErro(`A nova senha precisa de ao menos ${SENHA_MIN} caracteres.`)
    if (nova !== confirma) return setErro('A confirmação não confere com a nova senha.')
    setEnviando(true)
    const msg = await trocarSenha(atual, nova)
    setEnviando(false)
    if (msg) return setErro(msg)
    onClose?.()
  }

  return (
    <div className="mdl" role="dialog" aria-modal="true" aria-label="Alterar senha">
      <form onSubmit={onSubmit}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: 18, display: 'flex', gap: 8, alignItems: 'center' }}>
            <KeyRound size={18} /> {obrigatoria ? 'Defina sua senha' : 'Alterar senha'}
          </h3>
          {!obrigatoria && onClose && (
            <button type="button" className="sm" onClick={onClose} aria-label="Fechar">
              <X size={16} />
            </button>
          )}
        </div>

        {obrigatoria && (
          <p className="mut" style={{ margin: 0 }}>
            Você entrou com uma senha provisória. Para continuar, escolha uma senha pessoal.
          </p>
        )}

        {erro && (
          <div className="login-alert" role="alert">
            {erro}
          </div>
        )}

        <label>
          {obrigatoria ? 'Senha provisória' : 'Senha atual'}
          <input type="password" autoComplete="current-password" required value={atual} onChange={(e) => setAtual(e.target.value)} />
        </label>
        <label>
          Nova senha (mín. {SENHA_MIN} caracteres)
          <input type="password" autoComplete="new-password" required value={nova} onChange={(e) => setNova(e.target.value)} />
        </label>
        <label>
          Confirmar nova senha
          <input type="password" autoComplete="new-password" required value={confirma} onChange={(e) => setConfirma(e.target.value)} />
        </label>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          {obrigatoria ? (
            <button type="button" onClick={() => void sair()}>
              <LogOut size={16} /> Sair
            </button>
          ) : (
            <button type="button" onClick={onClose}>
              Cancelar
            </button>
          )}
          <button className="p" type="submit" disabled={enviando}>
            {enviando ? 'Salvando…' : 'Salvar senha'}
          </button>
        </div>
      </form>
    </div>
  )
}
