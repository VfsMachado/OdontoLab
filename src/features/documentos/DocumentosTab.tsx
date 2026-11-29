import { useState } from 'react'
import { FileCheck2, FileText, Pill, Printer, ShieldCheck, Stamp } from 'lucide-react'
import type { Atendimento, Documento, Paciente, TipoDocumento } from '../../domain/types'
import { dentroDoEscopo } from '../../domain/perfis'
import { emitirDocumento, validarDocumento } from '../../lib/acoes'
import { TIPO_DOCUMENTO_LABEL } from '../../lib/constants'
import { usePode, useStore, useUsuario } from '../../lib/store'
import { fmtData } from '../../lib/utils'

interface Template {
  titulo: string
  conteudo: string
}

const TEMPLATES: Record<TipoDocumento, Template[]> = {
  PRESCRICAO: [
    {
      titulo: 'Pós-operatório cirúrgico básico',
      conteudo:
        '1. Amoxicilina 500 mg — tomar 1 comprimido a cada 8 horas, por 7 dias.\n2. Ibuprofeno 600 mg — tomar 1 comprimido a cada 8 horas, se houver dor ou edema.\n3. Dipirona 500 mg — tomar 1 comprimido a cada 6 horas, em caso de dor intensa.\n4. Clorexidina 0,12% — bochechar 15 mL por 1 minuto, 2 vezes ao dia, por 5 dias.',
    },
    {
      titulo: 'Alívio de dor aguda (pulpite)',
      conteudo:
        '1. Cetoprofeno 100 mg — tomar 1 comprimido a cada 12 horas, por 3 dias.\n2. Paracetamol 750 mg — tomar 1 comprimido a cada 6 horas, se persistir a dor.',
    },
    {
      titulo: 'Profilaxia antibiótica (risco de endocardite)',
      conteudo:
        '1. Amoxicilina 500 mg — tomar 4 comprimidos (2 g no total) 1 hora antes do procedimento invasivo.',
    },
  ],
  ATESTADO: [
    {
      titulo: 'Atestado de comparecimento',
      conteudo:
        'Atesto, para os devidos fins, que o(a) paciente compareceu a esta clínica-escola nesta data para atendimento odontológico, no período de ___ às ___ horas.\n\nNecessita de ___ horas de repouso relativo.',
    },
  ],
  RELATORIO: [
    {
      titulo: 'Relatório clínico de procedimento',
      conteudo:
        'Paciente submetido(a) a procedimento odontológico nesta data, sob anestesia local, sem intercorrências transoperatórias.\n\nDescrição: ___\n\nProservação: retorno em ___ dias para avaliação.',
    },
  ],
}

export default function DocumentosTab({
  paciente,
  atendimento,
}: {
  paciente: Paciente
  atendimento?: Atendimento
}) {
  const documentos = useStore((s) => s.documentos)
  const atendimentos = useStore((s) => s.atendimentos)
  const usuarios = useStore((s) => s.usuarios)
  const especialidades = useStore((s) => s.especialidades)
  const usuario = useUsuario()
  const pode = usePode()

  const atendimentosPac = atendimentos
    .filter((a) => a.pacienteId === paciente.id && dentroDoEscopo(usuario, a.especialidadeId))
    .sort((a, b) => `${b.data}${b.hora}`.localeCompare(`${a.data}${a.hora}`))

  const [tipo, setTipo] = useState<TipoDocumento>('PRESCRICAO')
  const [titulo, setTitulo] = useState('')
  const [conteudo, setConteudo] = useState('')
  const [atSel, setAtSel] = useState<number | undefined>(
    atendimento?.id ?? atendimentosPac[0]?.id,
  )
  const [preview, setPreview] = useState<Documento | null>(null)

  const lista = documentos
    .filter((d) => d.pacienteId === paciente.id && dentroDoEscopo(usuario, d.especialidadeId))
    .sort((a, b) => b.id - a.id)

  const nomeDe = (uid?: number) => usuarios.find((u) => u.id === uid)?.nome ?? '—'
  const croDe = (uid?: number) => usuarios.find((u) => u.id === uid)?.cro ?? 'CRO —'

  const emitir = () => {
    const doc = emitirDocumento({
      pacienteId: paciente.id,
      atendimentoId: atSel,
      tipo,
      titulo,
      conteudo,
    })
    if (doc) {
      setPreview(doc)
      setTitulo('')
      setConteudo('')
    }
  }

  const aplicarTemplate = (t: Template) => {
    setTitulo(t.titulo)
    setConteudo(t.conteudo)
  }

  const doc = preview

  return (
    <div className="two">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="box">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Pill size={18} style={{ color: 'var(--ac)' }} />
            <h3 style={{ margin: 0 }}>Emitir documento clínico</h3>
          </div>

          <div className="tabs" style={{ marginBottom: 12 }}>
            {(Object.keys(TIPO_DOCUMENTO_LABEL) as TipoDocumento[]).map((t) => (
              <button
                key={t}
                className={tipo === t ? 'on' : ''}
                onClick={() => {
                  setTipo(t)
                  setTitulo('')
                  setConteudo('')
                }}
              >
                {TIPO_DOCUMENTO_LABEL[t]}
              </button>
            ))}
          </div>

          <label style={{ display: 'block', marginBottom: 10 }}>
            <span style={{ fontSize: 12.5, fontWeight: 700 }}>Atendimento vinculado</span>
            <select
              value={atSel ?? ''}
              onChange={(e) => setAtSel(e.target.value ? Number(e.target.value) : undefined)}
              style={{ width: '100%', marginTop: 4 }}
            >
              {atendimentosPac.map((a) => (
                <option key={a.id} value={a.id}>
                  {fmtData(a.data)} {a.hora} · {especialidades.find((e) => e.id === a.especialidadeId)?.sigla}
                </option>
              ))}
              {!atendimentosPac.length && <option value="">Sem atendimento na sua especialidade</option>}
            </select>
          </label>

          <div className="chips" style={{ marginBottom: 10 }}>
            {TEMPLATES[tipo].map((t) => (
              <button key={t.titulo} className="chip" onClick={() => aplicarTemplate(t)} type="button">
                {t.titulo}
              </button>
            ))}
          </div>

          <input
            placeholder="Título do documento"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            style={{ width: '100%', marginBottom: 8 }}
          />
          <textarea
            rows={6}
            placeholder="Conteúdo / posologia / descrição clínica"
            value={conteudo}
            onChange={(e) => setConteudo(e.target.value)}
          />

          <div className="acts" style={{ marginTop: 10 }}>
            <button className="p" onClick={emitir} disabled={!pode('documento.emitir')}>
              <FileCheck2 size={14} /> Emitir documento
            </button>
            <span className="mut" style={{ fontSize: 11 }}>
              A assinatura do professor supervisor é exigida para validade legal.
            </span>
          </div>
        </div>

        <div className="box">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <FileText size={18} style={{ color: 'var(--mut)' }} />
            <h3 style={{ margin: 0 }}>Documentos emitidos ({lista.length})</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {lista.map((d) => (
              <div
                key={d.id}
                style={{
                  padding: 12,
                  background: 'var(--col)',
                  borderRadius: 10,
                  border: '1px solid var(--bd)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <b>{d.titulo}</b>
                  <span className="bd">{TIPO_DOCUMENTO_LABEL[d.tipo]}</span>
                </div>
                <div className="chips" style={{ margin: '6px 0' }}>
                  <span className="chip" style={{ fontFamily: 'monospace' }}>
                    {d.numero}
                  </span>
                  <span className="chip">
                    {especialidades.find((e) => e.id === d.especialidadeId)?.sigla}
                  </span>
                  {d.validadoPorId ? (
                    <span className="bd ok">
                      <ShieldCheck size={11} /> validado
                    </span>
                  ) : (
                    <span className="bd warn">aguardando professor</span>
                  )}
                </div>
                <div className="acts" style={{ marginTop: 0 }}>
                  <button className="sm" onClick={() => setPreview(d)}>
                    Visualizar
                  </button>
                  {!d.validadoPorId && pode('documento.validar') && (
                    <button className="sm p" onClick={() => validarDocumento(d.id)}>
                      <Stamp size={12} /> Validar
                    </button>
                  )}
                  <span className="mut" style={{ fontSize: 11 }}>
                    {fmtData(d.emitidoEm.slice(0, 10))} · {nomeDe(d.emitidoPorId)}
                  </span>
                </div>
              </div>
            ))}
            {!lista.length && <p className="mut">Nenhum documento emitido na sua especialidade.</p>}
          </div>
        </div>
      </div>

      <div className="box">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <FileText size={18} style={{ color: 'var(--mut)' }} />
          <h3 style={{ margin: 0 }}>Visualização / impressão</h3>
        </div>

        {doc ? (
          <div className="doc-paper">
            <div style={{ textAlign: 'center', borderBottom: '1px solid var(--bd)', paddingBottom: 10, marginBottom: 12 }}>
              <b style={{ fontSize: 16, color: 'var(--ac)' }}>ODONTOLAB — CLÍNICA-ESCOLA DE ODONTOLOGIA</b>
              <p className="mut" style={{ margin: '2px 0 0', fontSize: 11 }}>
                {TIPO_DOCUMENTO_LABEL[doc.tipo]} · {doc.numero}
              </p>
            </div>
            <p style={{ fontSize: 13 }}>
              <b>Paciente:</b> {paciente.nome} — CPF: {paciente.cpf}
            </p>
            <p style={{ fontSize: 13 }}>
              <b>Documento:</b> {doc.titulo}
            </p>
            <div style={{ margin: '14px 0', fontSize: 13, lineHeight: 1.7, whiteSpace: 'pre-line' }}>
              {doc.conteudo}
            </div>
            <div
              style={{
                marginTop: 24,
                paddingTop: 14,
                borderTop: '1px dashed var(--bd)',
                display: 'flex',
                justifyContent: 'space-around',
                gap: 16,
                textAlign: 'center',
              }}
            >
              <div>
                <div style={{ fontSize: 12, fontWeight: 700 }}>{nomeDe(doc.emitidoPorId)}</div>
                <span className="mut" style={{ fontSize: 11 }}>
                  Aluno responsável · {croDe(doc.emitidoPorId)}
                </span>
              </div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700 }}>
                  {doc.validadoPorId ? nomeDe(doc.validadoPorId) : '_______________________'}
                </div>
                <span className="mut" style={{ fontSize: 11 }}>
                  Professor supervisor · {doc.validadoPorId ? croDe(doc.validadoPorId) : 'CRO'}
                </span>
              </div>
            </div>
            <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
              <button className="sm p" onClick={() => window.print()}>
                <Printer size={13} /> Imprimir
              </button>
            </div>
          </div>
        ) : (
          <p className="mut">Selecione um documento emitido ou gere um novo para visualizar.</p>
        )}
      </div>
    </div>
  )
}
