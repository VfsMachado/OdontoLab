import { useRef, useState } from 'react'
import { FileArchive, Image as ImageIcon, Lock, Paperclip, Upload } from 'lucide-react'
import type { Atendimento, Paciente, TipoAnexo } from '../../domain/types'
import { dentroDoEscopo } from '../../domain/perfis'
import { POLITICAS } from '../../domain/politicas'
import { anexarArquivo } from '../../lib/acoes'
import { TIPO_ANEXO_LABEL } from '../../lib/constants'
import { usePode, useStore, useUsuario } from '../../lib/store'
import { fmtData } from '../../lib/utils'

const TIPOS: TipoAnexo[] = ['RADIOGRAFIA', 'TOMOGRAFIA', 'FOTO', 'DOCUMENTO']

function tamanho(bytes: number) {
  if (bytes > 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${Math.round(bytes / 1024)} KB`
}

export default function AnexosTab({
  paciente,
  atendimento,
}: {
  paciente: Paciente
  atendimento?: Atendimento
}) {
  const anexos = useStore((s) => s.anexos)
  const atendimentos = useStore((s) => s.atendimentos)
  const usuarios = useStore((s) => s.usuarios)
  const especialidades = useStore((s) => s.especialidades)
  const usuario = useUsuario()
  const pode = usePode()

  const atendimentosPac = atendimentos
    .filter((a) => a.pacienteId === paciente.id && dentroDoEscopo(usuario, a.especialidadeId))
    .sort((a, b) => `${b.data}${b.hora}`.localeCompare(`${a.data}${a.hora}`))

  const [tipo, setTipo] = useState<TipoAnexo>('RADIOGRAFIA')
  const [descricao, setDescricao] = useState('')
  const [atSel, setAtSel] = useState<number | undefined>(
    atendimento?.id ?? atendimentosPac[0]?.id,
  )
  const inputRef = useRef<HTMLInputElement>(null)

  const lista = anexos
    .filter((a) => a.pacienteId === paciente.id && dentroDoEscopo(usuario, a.especialidadeId))
    .sort((a, b) => b.id - a.id)

  const nomeDe = (uid: number) => usuarios.find((u) => u.id === uid)?.nome ?? '—'

  return (
    <div className="two">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="box">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Upload size={18} style={{ color: 'var(--ac)' }} />
            <h3 style={{ margin: 0 }}>Enviar exame ou documento</h3>
          </div>

          <div className="tabs" style={{ marginBottom: 12 }}>
            {TIPOS.map((t) => (
              <button key={t} className={tipo === t ? 'on' : ''} onClick={() => setTipo(t)}>
                {TIPO_ANEXO_LABEL[t]}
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

          <label style={{ display: 'block', marginBottom: 10 }}>
            <span style={{ fontSize: 12.5, fontWeight: 700 }}>Descrição (opcional)</span>
            <input
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex.: TCFC pré-operatória da região do 36"
              style={{ width: '100%', marginTop: 4 }}
            />
          </label>

          <input
            ref={inputRef}
            type="file"
            accept={POLITICAS.anexos.aceitos.join(',')}
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (!file) return
              anexarArquivo({ pacienteId: paciente.id, atendimentoId: atSel, tipo, file, descricao })
              setDescricao('')
              e.target.value = ''
            }}
          />

          <button
            className="dropzone"
            type="button"
            disabled={!pode('anexo.enviar')}
            onClick={() => inputRef.current?.click()}
          >
            <Paperclip size={20} />
            <b>Selecionar arquivo</b>
            <span className="mut" style={{ fontSize: 11 }}>
              Imagem, PDF ou DICOM · até {POLITICAS.anexos.limiteMb} MB · vinculado à sua especialidade
            </span>
          </button>

          <div className="aviso" style={{ marginTop: 12 }}>
            <Lock size={15} />
            <span>
              <b>LGPD:</b> dado de saúde sensível. No backend o arquivo vai para storage privado com
              URL assinada, log de acesso e criptografia em repouso — nunca URL pública.
            </span>
          </div>
        </div>

        <div className="box">
          <h3>Anexos ({lista.length})</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {lista.map((a) => (
              <div
                key={a.id}
                style={{
                  padding: 12,
                  background: 'var(--col)',
                  borderRadius: 10,
                  border: '1px solid var(--bd)',
                  display: 'flex',
                  gap: 12,
                  alignItems: 'flex-start',
                }}
              >
                <div
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: 8,
                    background: 'var(--card)',
                    border: '1px solid var(--bd)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    overflow: 'hidden',
                  }}
                >
                  {a.mime.startsWith('image/') && a.url ? (
                    <img src={a.url} alt={a.nome} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : a.mime === 'application/pdf' ? (
                    <FileArchive size={22} style={{ color: 'var(--bad)' }} />
                  ) : (
                    <ImageIcon size={22} style={{ color: 'var(--mut)' }} />
                  )}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <b style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.nome}</b>
                    <span className="bd">{TIPO_ANEXO_LABEL[a.tipo]}</span>
                  </div>
                  {a.descricao && <p style={{ margin: '4px 0', fontSize: 12.5 }}>{a.descricao}</p>}
                  <div className="chips" style={{ margin: '6px 0 0' }}>
                    <span className="chip">{especialidades.find((e) => e.id === a.especialidadeId)?.sigla}</span>
                    <span className="chip">{tamanho(a.tamanhoBytes)}</span>
                    <span className="mut" style={{ fontSize: 11, alignSelf: 'center' }}>
                      {fmtData(a.enviadoEm.slice(0, 10))} · {nomeDe(a.enviadoPorId)}
                    </span>
                  </div>
                  {a.url ? (
                    <a href={a.url} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: 'var(--ac)' }}>
                      Abrir arquivo
                    </a>
                  ) : (
                    <span className="mut" style={{ fontSize: 11 }}>
                      Arquivo de demonstração — sem binário anexado
                    </span>
                  )}
                </div>
              </div>
            ))}
            {!lista.length && <p className="mut">Nenhum anexo nesta especialidade.</p>}
          </div>
        </div>
      </div>

      <div className="box">
        <h3>Tipos de exame aceitos</h3>
        <dl className="kv">
          <dt>Radiografia</dt>
          <dd>Panorâmica, periapical, interproximal — imagem ou PDF.</dd>
          <dt>Tomografia</dt>
          <dd>PDF do laudo ou DICOM (V2 com visualizador).</dd>
          <dt>Foto clínica</dt>
          <dd>Pré e pós-operatório; comparação lado a lado é V2.</dd>
          <dt>Documento</dt>
          <dd>Encaminhamentos, laudos externos, termos assinados.</dd>
          <dt>Vínculo</dt>
          <dd>Paciente + atendimento + especialidade + autor (auditoria).</dd>
        </dl>
        <p className="mut" style={{ fontSize: 11, marginBottom: 0 }}>
          No MVP o upload fica em memória (object URL). A estrutura já grava os metadados exigidos
          para migrar ao storage privado sem alterar as telas.
        </p>
      </div>
    </div>
  )
}
