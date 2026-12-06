// ============================================================================
// Evolução clínica — registro assinado e só-acréscimo
// ----------------------------------------------------------------------------
// Salvar = assinar. Depois disso o texto nunca muda (nem pelo autor, nem pelo
// professor, nem pelo admin). Correção entra como ADENDO com motivo, logo
// abaixo do original, que continua visível como foi escrito.
// ============================================================================

import { useState } from 'react'
import { FilePen, FileSignature, Lock, ShieldCheck } from 'lucide-react'
import type { Atendimento, Evolucao, Paciente } from '../../domain/types'
import { dentroDoEscopo } from '../../domain/perfis'
import { MOTIVO_MIN, retificarEvolucao, salvarEvolucao, validarEvolucao } from '../../lib/acoes'
import { usePode, useStore, useUsuario } from '../../lib/store'
import { fmtData } from '../../lib/utils'

const quando = (iso?: string) => (iso ? `${fmtData(iso.slice(0, 10))} às ${iso.slice(11, 16)}` : '—')

export default function EvolucaoTab({
  paciente,
  atendimento,
}: {
  paciente: Paciente
  atendimento?: Atendimento
}) {
  const evolucoes = useStore((s) => s.evolucoes)
  const atendimentos = useStore((s) => s.atendimentos)
  const usuarios = useStore((s) => s.usuarios)
  const especialidades = useStore((s) => s.especialidades)
  const carregando = useStore((s) => s.prontuario?.carregando ?? false)
  const usuario = useUsuario()
  const pode = usePode()

  // Evolução nova só no atendimento em cadeira (regra também no servidor).
  const emCurso = atendimentos.filter(
    (a) => a.pacienteId === paciente.id && a.status === 'EM' && dentroDoEscopo(usuario, a.especialidadeId),
  )
  const [texto, setTexto] = useState('')
  const [atSel, setAtSel] = useState<number | undefined>(atendimento?.id ?? emCurso[0]?.id)
  const atendimentoSel = emCurso.find((a) => a.id === atSel) ?? emCurso[0]

  const doPaciente = evolucoes.filter(
    (e) => e.pacienteId === paciente.id && dentroDoEscopo(usuario, e.especialidadeId),
  )
  const originais = doPaciente.filter((e) => !e.adendoDeId).sort((a, b) => b.id - a.id)
  const adendosDe = (id: number) => doPaciente.filter((e) => e.adendoDeId === id).sort((a, b) => a.id - b.id)
  const pendentes = doPaciente.filter((e) => !e.validadoPorId).length

  const nomeDe = (uid?: number) => usuarios.find((u) => u.id === uid)?.nome ?? '—'
  const sigla = (id: number) => especialidades.find((x) => x.id === id)?.sigla ?? '—'

  return (
    <div className="two two-evo">
      <section className="box">
        <header className="box-cab">
          <FilePen size={18} />
          <h3>Nova evolução</h3>
        </header>

        {emCurso.length > 0 ? (
          <>
            {emCurso.length > 1 && (
              <label className="campo">
                <span>Atendimento</span>
                <select value={atendimentoSel?.id ?? ''} onChange={(e) => setAtSel(Number(e.target.value))}>
                  {emCurso.map((a) => (
                    <option key={a.id} value={a.id}>
                      {fmtData(a.data)} {a.hora} · {sigla(a.especialidadeId)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <textarea
              rows={8}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Procedimento executado, queixa, materiais, intercorrências e orientações pós-consulta"
              disabled={!pode('clinica.editar')}
            />
            <div className="acts">
              <button
                className="p"
                disabled={!pode('clinica.editar') || !texto.trim()}
                onClick={() => {
                  if (salvarEvolucao(paciente.id, texto, atendimentoSel?.id)) setTexto('')
                }}
              >
                <FileSignature size={15} /> Assinar e salvar
              </button>
            </div>
            <p className="nota">
              <Lock size={12} /> Ao assinar, o texto fica travado. Correções depois disso entram como adendo, com
              motivo, e o original continua visível.
            </p>
          </>
        ) : (
          <p className="vazio">
            Evolução nova só com o paciente em atendimento. Para completar um atendimento encerrado, use{' '}
            <b>Adendo</b> na evolução ao lado.
          </p>
        )}
      </section>

      <section className="box">
        <header className="box-cab">
          <FileSignature size={18} />
          <h3>Evoluções</h3>
          <span className="cont">{originais.length}</span>
          {pendentes > 0 && <span className="bd warn">{pendentes} sem validação</span>}
        </header>

        <div className="pilha">
          {originais.map((e) => (
            <Registro
              key={e.id}
              e={e}
              adendos={adendosDe(e.id)}
              carregando={carregando}
              nomeDe={nomeDe}
              sigla={sigla(e.especialidadeId)}
              podeRetificar={
                pode('clinica.editar') && (e.autorId === usuario.id || pode('clinica.validar'))
              }
              podeValidar={pode('clinica.validar')}
            />
          ))}
          {!originais.length && (
            <p className="vazio">
              {carregando ? 'Abrindo prontuário' : 'Ainda não há evolução deste paciente na sua especialidade.'}
            </p>
          )}
        </div>
      </section>
    </div>
  )
}

function Registro({
  e,
  adendos,
  carregando,
  nomeDe,
  sigla,
  podeRetificar,
  podeValidar,
}: {
  e: Evolucao
  adendos: Evolucao[]
  carregando: boolean
  nomeDe: (id?: number) => string
  sigla: string
  podeRetificar: boolean
  podeValidar: boolean
}) {
  const [aberto, setAberto] = useState(false)
  const [texto, setTexto] = useState('')
  const [motivo, setMotivo] = useState('')
  const corpo = (x: Evolucao) =>
    x.texto ? <p className="reg-texto">{x.texto}</p> : <p className="reg-texto mut">{carregando ? 'Carregando' : '—'}</p>

  return (
    <article className="reg">
      <div className="reg-cab">
        <b>{quando(e.criadoEm)}</b>
        <span className="chip">{sigla}</span>
        {adendos.length > 0 && <span className="bd info">{adendos.length === 1 ? '1 adendo' : `${adendos.length} adendos`}</span>}
        <Validacao x={e} nomeDe={nomeDe} podeValidar={podeValidar} />
      </div>
      {corpo(e)}
      <p className="assinatura">
        <Lock size={11} /> Assinado por {nomeDe(e.autorId)} em {quando(e.criadoEm)}
      </p>

      {adendos.map((a) => (
        <div key={a.id} className="adendo">
          <div className="reg-cab">
            <b>Adendo · {quando(a.criadoEm)}</b>
            <Validacao x={a} nomeDe={nomeDe} podeValidar={podeValidar} />
          </div>
          {a.motivo && <p className="motivo">Motivo: {a.motivo}</p>}
          {corpo(a)}
          <p className="assinatura">
            <Lock size={11} /> Assinado por {nomeDe(a.autorId)}
          </p>
        </div>
      ))}

      {podeRetificar && !aberto && (
        <button className="sm" onClick={() => setAberto(true)}>
          <FilePen size={13} /> Adendo
        </button>
      )}
      {aberto && (
        <div className="adendo-form">
          <label className="campo">
            <span>Motivo da retificação</span>
            <input
              value={motivo}
              onChange={(ev) => setMotivo(ev.target.value)}
              placeholder="Ex.: dente informado errado, faltou registrar a anestesia"
              maxLength={300}
            />
          </label>
          <textarea
            rows={4}
            value={texto}
            onChange={(ev) => setTexto(ev.target.value)}
            placeholder="Texto do adendo"
          />
          <div className="acts">
            <button
              className="p sm"
              disabled={motivo.trim().length < MOTIVO_MIN || !texto.trim()}
              onClick={() => {
                if (retificarEvolucao(e.id, texto, motivo)) {
                  setAberto(false)
                  setTexto('')
                  setMotivo('')
                }
              }}
            >
              <FileSignature size={13} /> Assinar adendo
            </button>
            <button className="sm" onClick={() => setAberto(false)}>
              Cancelar
            </button>
            {motivo.trim().length > 0 && motivo.trim().length < MOTIVO_MIN && (
              <span className="nota">Motivo com pelo menos {MOTIVO_MIN} caracteres</span>
            )}
          </div>
        </div>
      )}
    </article>
  )
}

function Validacao({
  x,
  nomeDe,
  podeValidar,
}: {
  x: Evolucao
  nomeDe: (id?: number) => string
  podeValidar: boolean
}) {
  if (x.validadoPorId)
    return (
      <span className="bd ok" title={`Validado por ${nomeDe(x.validadoPorId)} em ${quando(x.validadoEm)}`}>
        <ShieldCheck size={11} /> validado por {nomeDe(x.validadoPorId).split(' ').slice(-1)[0]}
      </span>
    )
  if (podeValidar)
    return (
      <button className="sm" onClick={() => validarEvolucao(x.id)}>
        <ShieldCheck size={12} /> Validar
      </button>
    )
  return <span className="bd warn">aguardando validação</span>
}
