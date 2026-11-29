// Cadastro / edição de paciente — seções, máscaras e conferência na hora.
import { useState } from 'react'
import type { Anamnese, Paciente } from '../../domain/types'
import {
  cpfValido,
  dataValida,
  formatarCep,
  formatarCpf,
  formatarTelefone,
  idadeEm,
  soDigitos,
  telefoneValido,
} from '../../domain/validacao'
import { criarPaciente, editarPaciente } from '../../lib/acoes'
import { HOJE } from '../../lib/constants'
import Modal, { Campo, Secao, focarPrimeiroErro } from '../../components/Modal'

const ANAMNESE: { k: keyof Anamnese; rotulo: string }[] = [
  { k: 'hipertenso', rotulo: 'Hipertensão' },
  { k: 'diabetico', rotulo: 'Diabetes' },
  { k: 'cardiopata', rotulo: 'Cardiopatia' },
  { k: 'anticoagulante', rotulo: 'Usa anticoagulante' },
  { k: 'hemorragia', rotulo: 'Histórico de hemorragia' },
  { k: 'gestante', rotulo: 'Gestante' },
  { k: 'fumante', rotulo: 'Fumante' },
]

interface Props {
  paciente?: Paciente
  onClose: () => void
}

export default function PacienteForm({ paciente: p, onClose }: Props) {
  const [v, setV] = useState({
    nome: p?.nome ?? '',
    cpf: p && p.cpf !== '—' ? p.cpf : '',
    rg: p?.rg ?? '',
    nascimento: p?.nascimento ?? '',
    sexo: p?.sexo ?? '',
    telefone: p && p.telefone !== '—' ? p.telefone : '',
    whatsapp: p?.whatsapp ?? '',
    cep: p?.cep ?? '',
    endereco: p && p.endereco !== '—' ? p.endereco : '',
    responsavel: p?.responsavel ?? '',
    alergias: p && p.alergias !== 'Nenhuma' ? p.alergias : '',
    observacoes: p && p.observacoes !== '—' ? p.observacoes : '',
  })
  const [anamnese, setAnamnese] = useState<Set<keyof Anamnese>>(
    new Set(ANAMNESE.map((a) => a.k).filter((k) => p?.anamnese?.[k])),
  )
  const [tentou, setTentou] = useState(false)
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setV((x) => ({ ...x, [k]: e.target.value }))

  const idade = dataValida(v.nascimento) && v.nascimento <= HOJE ? idadeEm(v.nascimento, HOJE) : null
  const menor = idade !== null && idade < 18

  const erros = {
    nome: v.nome.trim().length < 3 ? 'Informe o nome completo.' : null,
    nascimento: !v.nascimento
      ? 'Informe a data de nascimento.'
      : idade === null
        ? 'Data inválida ou no futuro.'
        : null,
    cpf:
      soDigitos(v.cpf) && !cpfValido(v.cpf) && soDigitos(v.cpf) !== soDigitos(p?.cpf)
        ? 'CPF inválido — confira os números.'
        : null,
    telefone: !telefoneValido(v.telefone) ? 'Informe o telefone com DDD.' : null,
    whatsapp: soDigitos(v.whatsapp) && !telefoneValido(v.whatsapp) ? 'Número incompleto.' : null,
    responsavel: menor && v.responsavel.trim().length < 3 ? 'Obrigatório para menor de idade.' : null,
  }
  const mostra = (k: keyof typeof erros) => (tentou || (k === 'cpf' && soDigitos(v.cpf).length === 11) ? erros[k] : null)

  const salvar = () => {
    setTentou(true)
    if (Object.values(erros).some(Boolean)) return focarPrimeiroErro()
    const dados = { ...v, anamnese: [...anamnese].join(',') }
    const ok = p ? editarPaciente(p.id, dados) : criarPaciente(dados)
    if (ok) onClose()
  }

  return (
    <Modal
      largo
      titulo={p ? 'Editar paciente' : 'Novo paciente'}
      subtitulo="Campos com * são obrigatórios."
      onClose={onClose}
      onSubmit={salvar}
      rodape={
        <>
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="p" type="submit">
            {p ? 'Salvar alterações' : 'Cadastrar paciente'}
          </button>
        </>
      }
    >
      <Secao titulo="Identificação">
        <Campo rotulo="Nome completo" obrigatorio largo erro={mostra('nome')}>
          <input value={v.nome} onChange={set('nome')} autoFocus autoComplete="off" />
        </Campo>
        <Campo rotulo="CPF" erro={mostra('cpf')} ajuda="Opcional para crianças sem documento.">
          <input
            value={v.cpf}
            inputMode="numeric"
            placeholder="000.000.000-00"
            onChange={(e) => setV((x) => ({ ...x, cpf: formatarCpf(e.target.value) }))}
          />
        </Campo>
        <Campo rotulo="RG">
          <input value={v.rg} onChange={set('rg')} />
        </Campo>
        <Campo
          rotulo="Data de nascimento"
          obrigatorio
          erro={mostra('nascimento')}
          ajuda={idade !== null ? `${idade} anos${menor ? ' — menor de idade' : ''}` : undefined}
        >
          <input type="date" value={v.nascimento} max={HOJE} onChange={set('nascimento')} />
        </Campo>
        <Campo rotulo="Sexo">
          <select value={v.sexo} onChange={set('sexo')}>
            <option value="">Não informado</option>
            <option>Feminino</option>
            <option>Masculino</option>
            <option>Outro</option>
          </select>
        </Campo>
        {(menor || v.responsavel) && (
          <Campo rotulo="Responsável legal" obrigatorio={menor} largo erro={mostra('responsavel')}>
            <input value={v.responsavel} onChange={set('responsavel')} placeholder="Nome e parentesco" />
          </Campo>
        )}
      </Secao>

      <Secao titulo="Contato e endereço">
        <Campo rotulo="Telefone" obrigatorio erro={mostra('telefone')}>
          <input
            value={v.telefone}
            inputMode="tel"
            placeholder="(71) 98888-7777"
            onChange={(e) => setV((x) => ({ ...x, telefone: formatarTelefone(e.target.value) }))}
          />
        </Campo>
        <Campo rotulo="WhatsApp" erro={mostra('whatsapp')} ajuda="Deixe vazio se for o mesmo telefone.">
          <input
            value={v.whatsapp}
            inputMode="tel"
            placeholder="(71) 98888-7777"
            onChange={(e) => setV((x) => ({ ...x, whatsapp: formatarTelefone(e.target.value) }))}
          />
        </Campo>
        <Campo rotulo="CEP">
          <input
            value={v.cep}
            inputMode="numeric"
            placeholder="40000-000"
            onChange={(e) => setV((x) => ({ ...x, cep: formatarCep(e.target.value) }))}
          />
        </Campo>
        <Campo rotulo="Endereço" largo>
          <input value={v.endereco} onChange={set('endereco')} placeholder="Rua, número, bairro, cidade" />
        </Campo>
      </Secao>

      <Secao titulo="Saúde (anamnese)">
        <div className="span-2 chips-check">
          {ANAMNESE.map((a) => (
            <label key={a.k} className={`chip-check${anamnese.has(a.k) ? ' on' : ''}`}>
              <input
                type="checkbox"
                checked={anamnese.has(a.k)}
                onChange={(e) =>
                  setAnamnese((s) => {
                    const n = new Set(s)
                    if (e.target.checked) n.add(a.k)
                    else n.delete(a.k)
                    return n
                  })
                }
              />
              {a.rotulo}
            </label>
          ))}
        </div>
        <Campo rotulo="Alergias" largo ajuda="Ex.: penicilina, látex, anestésico. Vazio = nenhuma conhecida.">
          <input value={v.alergias} onChange={set('alergias')} />
        </Campo>
        <Campo rotulo="Observações clínicas" largo>
          <textarea rows={3} value={v.observacoes} onChange={set('observacoes')} />
        </Campo>
      </Secao>
    </Modal>
  )
}
