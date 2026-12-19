# Deploy — Supabase + Vercel

Arquitetura de produção:

```
Navegador ──► Vercel ──┬── tela (dist/, arquivos estáticos)
                       └── /api/* → função Node (Express, sem estado)
                                     ├── Supabase Postgres  (schema odontolab, só o servidor acessa)
                                     └── Supabase Storage   (bucket privado "anexos")
   └── envio de anexos: direto para o Storage com URL de uso único
```

## 1. Supabase

1. Crie o projeto em **supabase.com** → *New project*, região **South America (São Paulo)**.
   Guarde a senha do banco.
2. No seu computador, na pasta do projeto, crie um arquivo `.env` com estas variáveis (ele nunca vai para o GitHub):
   - `DATABASE_URL` → botão **Connect** do projeto → **Transaction pooler** (porta 6543),
     trocando `[YOUR-PASSWORD]` pela senha do banco.
   - `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` → *Project Settings → API*.
   - `ODONTOLAB_SEED` → `demo` (apresentação) ou `vazio` (uso real).
3. Rode:
   ```
   npm install
   npm run db:setup
   ```
   Isso cria as tabelas, grava os dados iniciais e cria o bucket privado de anexos.
   No modo `vazio`, a senha provisória do administrador aparece no terminal — anote.
4. Teste local já usando o Supabase: `npm run dev` → http://localhost:5173

> `npm run db:setup` pode ser rodado de novo sem apagar nada. Para apagar **tudo** e
> recomeçar: `npm run db:reset` (cuidado em produção).

## 2. Vercel

1. Suba o código: `git add -A && git commit -m "..." && git push`.
2. Em **vercel.com** → *Add New → Project* → importe o repositório `OdontoLab`.
   O `vercel.json` já define o build — não mude as opções de framework.
3. Em *Environment Variables*, adicione (os mesmos valores do `.env`):
   - `DATABASE_URL`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ODONTOLAB_JWT_SECRET` (gere um novo; **obrigatório** na Vercel)
4. *Deploy*. Depois, abra `https://<seu-projeto>.vercel.app/api/v1/saude` — deve
   responder `{"ok":true,"banco":"postgres"}`.

A cada `git push` na `main`, a Vercel publica a nova versão sozinha.

## 3. Primeiro teste em produção (checklist)

- [ ] Login com uma conta e logout
- [ ] Recepção faz check-in; aluno vê o paciente na fila
- [ ] Aluno registra evolução e conclui; professor valida
- [ ] **Anexo**: enviar uma imagem e abri-la (testa o Storage de ponta a ponta)
- [ ] Admin cria usuário → login com senha provisória → troca obrigatória

## Planos e custos

| Serviço | Grátis | Pago | Observação |
|---|---|---|---|
| Supabase | Free | Pro | Free pausa após 7 dias sem uso e não tem backup diário |
| Vercel | Hobby | Pro | Hobby é só para uso pessoal/não comercial |

Com **dados reais de pacientes**, use o Supabase Pro (backups) e confirme com o curso se o
uso se enquadra como comercial na Vercel.

## Segurança — o que já está coberto

- Tabelas no schema `odontolab` (fora da API pública do Supabase) e com RLS ligado sem
  políticas: a chave `anon` não lê nada.
- A `SUPABASE_SERVICE_ROLE_KEY` fica só no servidor (nunca vai para a tela).
- Bucket de anexos **privado**; leitura via link temporário (5 min) após checar escopo,
  com registro na auditoria.
- Sessão em cookie httpOnly + Secure; escritas serializadas no banco (sem conflito entre
  instâncias); limite de tentativas de login guardado no banco.
