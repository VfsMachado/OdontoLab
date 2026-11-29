-- ============================================================================
-- OdontoLab — esquema do banco (Supabase / PostgreSQL)
-- ----------------------------------------------------------------------------
-- Aplicado automaticamente por `npm run db:setup` (pode rodar mais de uma vez).
--
-- Segurança: as tabelas ficam no schema `odontolab`, que NÃO é exposto pela
-- API pública do Supabase, e têm RLS ligado sem nenhuma política — ou seja,
-- só o servidor (conectado com a senha do banco) lê e grava. Quem tiver a
-- chave "anon" do projeto não consegue ver nada.
--
-- Modelo: cada registro do sistema é uma linha (coleção, id, dados em jsonb).
-- Assim as regras de negócio continuam todas no código (src/domain), testadas.
-- O modelo relacional completo de destino está em docs/modelo-dados.sql.
-- ============================================================================

create schema if not exists odontolab;
revoke all on schema odontolab from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on schema odontolab from anon, authenticated';
  end if;
end $$;

create table if not exists odontolab.registros (
  colecao        text        not null,
  id             integer     not null,
  dados          jsonb       not null,
  atualizado_em  timestamptz not null default now(),
  primary key (colecao, id)
);

-- Consultas úteis no painel do Supabase, ex.:
--   select dados->>'nome' from odontolab.registros where colecao = 'pacientes';
create index if not exists registros_paciente_idx
  on odontolab.registros (colecao, ((dados->>'pacienteId')::int));

create table if not exists odontolab.credenciais (
  usuario_id     integer     primary key,
  hash           text        not null,          -- bcrypt
  versao         integer     not null default 1,
  deve_trocar    boolean     not null default false,
  atualizado_em  timestamptz not null default now()
);

create table if not exists odontolab.tentativas (
  chave  text        primary key,                -- c:<email> ou i:<ip>
  n      integer     not null,
  ate    timestamptz not null
);

create table if not exists odontolab.meta (
  chave  text primary key,
  valor  text not null
);

-- Trilha de auditoria: tabela própria, só acréscimo, lida por páginas.
create table if not exists odontolab.auditoria (
  id           bigserial   primary key,
  em           text        not null,            -- AAAA-MM-DDTHH:mm (hora da clínica)
  usuario_id   integer     not null,
  acao         text        not null,
  entidade     text        not null,
  entidade_id  text,
  detalhe      text,
  criado_em    timestamptz not null default now()
);

-- Versão dos dados: a tela só baixa tudo de novo quando este número muda.
insert into odontolab.meta (chave, valor) values ('versao', '1') on conflict (chave) do nothing;

-- Migração (v1.3): eventos antigos guardados em "registros" vão para a tabela própria.
insert into odontolab.auditoria (em, usuario_id, acao, entidade, entidade_id, detalhe)
select dados->>'em', (dados->>'usuarioId')::int, dados->>'acao', dados->>'entidade',
       dados->>'entidadeId', dados->>'detalhe'
from odontolab.registros where colecao = 'auditoria' order by id;
delete from odontolab.registros where colecao = 'auditoria';

alter table odontolab.auditoria   enable row level security;
alter table odontolab.registros   enable row level security;
alter table odontolab.credenciais enable row level security;
alter table odontolab.tentativas  enable row level security;
alter table odontolab.meta        enable row level security;
