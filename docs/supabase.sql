-- Bomber Idle: tabela do save na nuvem (Supabase).
-- Rode uma vez no painel do Supabase: SQL Editor -> New query -> cole tudo -> Run.
--
-- Cada jogador tem uma linha (o save mais recente dele). As regras de
-- segurança (RLS) deixam cada um ler e gravar SÓ o próprio save: a chave
-- pública (anon key) que fica no site não dá acesso ao save de ninguém.

create table if not exists public.saves (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  saved_at     bigint      not null,                 -- hora do save no jogo (ms)
  format       text        not null default 'gzip-base64',
  data         text        not null,                 -- o save, compactado
  coins_earned numeric,                              -- só para mostrar na escolha de save
  maps         integer,
  game_version text,
  device       text,
  updated_at   timestamptz not null default now(),
  constraint save_size check (length(data) < 8000000)
);

alter table public.saves enable row level security;

-- Acesso pela API: só para quem está logado (nunca para visitantes sem conta).
-- Necessário quando o projeto foi criado sem "conceder acesso à API para
-- novas tabelas automaticamente"; com a opção ligada, não faz mal repetir.
revoke all on public.saves from anon;
grant select, insert, update, delete on public.saves to authenticated;

drop policy if exists "ler o proprio save" on public.saves;
drop policy if exists "criar o proprio save" on public.saves;
drop policy if exists "atualizar o proprio save" on public.saves;
drop policy if exists "apagar o proprio save" on public.saves;

create policy "ler o proprio save" on public.saves
  for select using (auth.uid() = user_id);
create policy "criar o proprio save" on public.saves
  for insert with check (auth.uid() = user_id);
create policy "atualizar o proprio save" on public.saves
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "apagar o proprio save" on public.saves
  for delete using (auth.uid() = user_id);
