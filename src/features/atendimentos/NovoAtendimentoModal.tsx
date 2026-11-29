import FormModal from '../../components/FormModal'
import { criarAtendimento } from '../../lib/api'
import { HOJE } from '../../lib/constants'
import { useStore } from '../../lib/store'

export default function NovoAtendimentoModal({
  inicial,
  onClose,
}: {
  inicial?: { data?: string; hora?: string }
  onClose: () => void
}) {
  const pacientes = useStore((s) => s.pacientes)
  const dentistas = useStore((s) => s.dentistas)
  const procedimentos = useStore((s) => s.procedimentos)

  return (
    <FormModal
      titulo="Agendar Novo Atendimento"
      submitLabel="Confirmar Agendamento"
      onClose={onClose}
      campos={[
        {
          name: 'pacienteId',
          label: 'Paciente',
          opcoes: pacientes.map((p) => ({ value: String(p.id), label: `${p.nome} (CPF: ${p.cpf})` })),
        },
        {
          name: 'dentistaId',
          label: 'Profissional / Dentista',
          opcoes: dentistas.map((d) => ({ value: String(d.id), label: `${d.nome} (${d.cro})` })),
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
          name: 'procedimento',
          label: 'Procedimento Inicial',
          opcoes: procedimentos.map((p) => ({
            value: p.nome,
            label: `${p.nome} (${p.duracaoMin} min - R$ ${p.valor.toFixed(2)})`,
          })),
        },
      ]}
      onSubmit={(v) =>
        criarAtendimento({
          pacienteId: Number(v.pacienteId),
          dentistaId: Number(v.dentistaId),
          data: v.data,
          hora: v.hora,
          procedimento: v.procedimento,
        })
      }
    />
  )
}
