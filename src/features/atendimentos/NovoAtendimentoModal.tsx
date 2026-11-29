import FormModal from '../../components/FormModal'
import { criarAtendimento } from '../../lib/acoes'
import { HOJE } from '../../lib/constants'
import { useStore, useUsuario } from '../../lib/store'
import { dentroDoEscopo } from '../../domain/perfis'
import { pacientesVisiveis } from '../../domain/consultas'

export default function NovoAtendimentoModal({
  inicial,
  onClose,
}: {
  inicial?: { data?: string; hora?: string }
  onClose: () => void
}) {
  const pacientes = useStore((s) => s.pacientes)
  const usuarios = useStore((s) => s.usuarios)
  const especialidades = useStore((s) => s.especialidades)
  const procedimentos = useStore((s) => s.procedimentos)
  const atendimentos = useStore((s) => s.atendimentos)
  const usuario = useUsuario()

  const pacientesOk = pacientesVisiveis(usuario, pacientes, atendimentos).filter((p) => p.ativo)
  const especialidadesOk = especialidades.filter(
    (e) => e.ativa && dentroDoEscopo(usuario, e.id),
  )
  const alunos = usuarios.filter(
    (u) => u.ativo && (u.perfil === 'ALUNO' || u.perfil === 'PROFESSOR'),
  )

  return (
    <FormModal
      titulo="Agendar Novo Atendimento"
      submitLabel="Confirmar Agendamento"
      onClose={onClose}
      campos={[
        {
          name: 'pacienteId',
          label: 'Paciente',
          required: true,
          opcoes: pacientesOk.map((p) => ({
            value: String(p.id),
            label: `${p.nome}${p.cpf !== '—' ? ` (CPF: ${p.cpf})` : ''}`,
          })),
        },
        {
          name: 'especialidadeId',
          label: 'Especialidade',
          required: true,
          opcoes: especialidadesOk.map((e) => ({ value: String(e.id), label: `${e.nome} (${e.sigla})` })),
          defaultValue: String(especialidadesOk[0]?.id ?? ''),
          ajuda: 'Toda a agenda, prontuário e anexos são filtrados por esta especialidade.',
        },
        {
          name: 'alunoId',
          label: 'Aluno / Professor responsável',
          opcoes: [
            { value: '', label: '— Definir quando puxar da fila (recepção) —' },
            ...alunos.map((u) => ({ value: String(u.id), label: `${u.nome} · ${u.perfil}` })),
          ],
          ajuda: 'Deixe em branco para a recepção apenas agendar; o aluno se vincula ao puxar da fila.',
        },
        {
          name: 'data',
          label: 'Data do Atendimento',
          type: 'date',
          required: true,
          defaultValue: inicial?.data ?? HOJE,
        },
        {
          name: 'hora',
          label: 'Horário Previsto',
          type: 'time',
          required: true,
          defaultValue: inicial?.hora ?? '14:00',
        },
        {
          name: 'procedimentoId',
          label: 'Procedimento inicial (opcional)',
          opcoes: [
            { value: '', label: '— Definir durante o atendimento —' },
            ...procedimentos
              .filter((p) => p.ativo)
              .map((p) => {
                const esp = especialidades.find((e) => e.id === p.especialidadeId)?.sigla ?? '—'
                return { value: String(p.id), label: `${p.nome} · ${esp} · ${p.duracaoMin} min` }
              }),
          ],
        },
      ]}
      onSubmit={(v) =>
        criarAtendimento({
          pacienteId: Number(v.pacienteId),
          especialidadeId: Number(v.especialidadeId),
          alunoId: v.alunoId ? Number(v.alunoId) : undefined,
          data: v.data,
          hora: v.hora,
          procedimentoId: v.procedimentoId ? Number(v.procedimentoId) : undefined,
        })
      }
    />
  )
}
