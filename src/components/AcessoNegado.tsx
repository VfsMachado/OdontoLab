import { Lock } from 'lucide-react'

export default function AcessoNegado({ recurso = 'esta área' }: { recurso?: string }) {
  return (
    <div className="box" style={{ textAlign: 'center', padding: 48 }}>
      <Lock size={32} style={{ color: 'var(--mut)', marginBottom: 10 }} />
      <h2 style={{ margin: '0 0 6px' }}>Acesso restrito</h2>
      <p className="mut" style={{ margin: 0 }}>
        Seu perfil não tem permissão para acessar {recurso}.
      </p>
    </div>
  )
}
