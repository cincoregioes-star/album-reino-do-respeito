-- ===== origem: PAINEL_PILOTO.sql (cbp_ → rrp_) =====
-- ============================================================
-- REINO DO RESPEITO — PAINEL DO PROFESSOR
-- Rode este arquivo inteiro no SQL Editor do Supabase (uma vez).
--
-- Privacidade (LGPD):
--  * Nenhum nome de aluno é guardado. O aluno é identificado por um
--    código aleatório; a relação código ↔ nome fica só com o professor.
--  * O app do aluno só ENVIA o próprio progresso (figurinhas, simulados,
--    pacotes e data de uso). Não consegue ler nada do banco.
--  * Professores (login da escola) veem só a própria escola;
--    a Secretaria (login da rede) vê todas.
--  * Todas as tabelas têm RLS ligado e nenhuma política: o acesso é
--    feito apenas pelas funções abaixo.
-- ============================================================

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.rrp_escolas (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  criado_em timestamptz not null default now()
);

create table if not exists public.rrp_turmas (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.rrp_escolas(id) on delete cascade,
  nome text not null,
  criado_em timestamptz not null default now(),
  unique (escola_id, nome)
);

create table if not exists public.rrp_alunos (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.rrp_turmas(id) on delete cascade,
  numero int not null,
  codigo text not null unique,
  device_id text,
  vinculado_em timestamptz,
  figurinhas int not null default 0,
  simulados int not null default 0,
  pacotes int not null default 0,
  ultimo_uso timestamptz,
  tentativa_outro_aparelho timestamptz,
  unique (turma_id, numero)
);

create table if not exists public.rrp_usuarios (
  id uuid primary key default gen_random_uuid(),
  usuario text not null unique,
  senha_hash text not null,
  nome text not null,
  perfil text not null check (perfil in ('secretaria','escola')),
  escola_id uuid references public.rrp_escolas(id) on delete cascade,
  criado_em timestamptz not null default now()
);

create table if not exists public.rrp_sessoes (
  token uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.rrp_usuarios(id) on delete cascade,
  expira_em timestamptz not null default now() + interval '12 hours'
);

alter table public.rrp_escolas  enable row level security;
alter table public.rrp_turmas   enable row level security;
alter table public.rrp_alunos   enable row level security;
alter table public.rrp_usuarios enable row level security;
alter table public.rrp_sessoes  enable row level security;
revoke all on public.rrp_escolas, public.rrp_turmas, public.rrp_alunos, public.rrp_usuarios, public.rrp_sessoes from anon, authenticated;

-- ---------- utilitários internos ----------
create or replace function public.rrp_novo_codigo() returns text
language plpgsql security definer set search_path = public as $$
declare alfabeto text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; c text; i int;
begin
  loop
    c := '';
    for i in 1..5 loop
      c := c || substr(alfabeto, 1 + floor(random() * length(alfabeto))::int, 1);
    end loop;
    exit when not exists (select 1 from rrp_alunos where codigo = c);
  end loop;
  return c;
end $$;

create or replace function public.rrp_sessao(p_token uuid) returns public.rrp_usuarios
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios;
begin
  select us.* into u from rrp_sessoes s join rrp_usuarios us on us.id = s.usuario_id
   where s.token = p_token and s.expira_em > now();
  if u.id is null then raise exception 'sessao_invalida'; end if;
  return u;
end $$;

create or replace function public.rrp_pode_turma(u public.rrp_usuarios, p_turma uuid) returns boolean
language sql security definer set search_path = public as $$
  select u.perfil = 'secretaria' or exists (select 1 from rrp_turmas t where t.id = p_turma and t.escola_id = u.escola_id);
$$;

-- ---------- funções do aluno (app) ----------
create or replace function public.rrp_aluno_vincular(p_codigo text, p_device text) returns json
language plpgsql security definer set search_path = public as $$
declare a rrp_alunos; t rrp_turmas; e rrp_escolas;
begin
  select * into a from rrp_alunos where codigo = upper(trim(p_codigo));
  if a.id is null then return json_build_object('ok', false, 'erro', 'codigo_invalido'); end if;
  if a.device_id is not null and a.device_id <> p_device then
    update rrp_alunos set tentativa_outro_aparelho = now() where id = a.id;
    return json_build_object('ok', false, 'erro', 'outro_aparelho');
  end if;
  if a.device_id is null then
    update rrp_alunos set device_id = p_device, vinculado_em = now() where id = a.id;
  end if;
  select * into t from rrp_turmas where id = a.turma_id;
  select * into e from rrp_escolas where id = t.escola_id;
  return json_build_object('ok', true, 'escola', e.nome, 'turma', t.nome, 'numero', a.numero);
end $$;

create or replace function public.rrp_aluno_progresso(p_codigo text, p_device text, p_figurinhas int, p_simulados int, p_pacotes int) returns json
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update rrp_alunos set
    figurinhas = least(greatest(coalesce(p_figurinhas,0),0),50),
    simulados  = least(greatest(coalesce(p_simulados,0),0),5),
    pacotes    = least(greatest(coalesce(p_pacotes,0),0),999),
    ultimo_uso = now()
  where codigo = upper(trim(p_codigo)) and device_id = p_device;
  get diagnostics n = row_count;
  return json_build_object('ok', n = 1);
end $$;

-- ---------- funções do painel ----------
create or replace function public.rrp_login(p_usuario text, p_senha text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u rrp_usuarios; tk uuid;
begin
  select * into u from rrp_usuarios where usuario = lower(trim(p_usuario));
  if u.id is null or u.senha_hash <> extensions.crypt(p_senha, u.senha_hash) then
    perform pg_sleep(0.6);
    return json_build_object('ok', false, 'erro', 'Usuário ou senha incorretos.');
  end if;
  delete from rrp_sessoes where expira_em < now();
  insert into rrp_sessoes(usuario_id) values (u.id) returning token into tk;
  return json_build_object('ok', true, 'token', tk, 'nome', u.nome, 'perfil', u.perfil);
end $$;

create or replace function public.rrp_logout(p_token uuid) returns json
language sql security definer set search_path = public as $$
  delete from rrp_sessoes where token = p_token; select json_build_object('ok', true);
$$;

create or replace function public.rrp_trocar_senha(p_token uuid, p_atual text, p_nova text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u rrp_usuarios := rrp_sessao(p_token);
begin
  if u.senha_hash <> extensions.crypt(p_atual, u.senha_hash) then return json_build_object('ok', false, 'erro', 'Senha atual incorreta.'); end if;
  if length(coalesce(p_nova,'')) < 8 then return json_build_object('ok', false, 'erro', 'A nova senha precisa ter pelo menos 8 caracteres.'); end if;
  update rrp_usuarios set senha_hash = extensions.crypt(p_nova, extensions.gen_salt('bf')) where id = u.id;
  return json_build_object('ok', true);
end $$;

create or replace function public.rrp_painel(p_token uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token);
begin
  return json_build_object(
    'ok', true, 'nome', u.nome, 'perfil', u.perfil,
    'escolas', coalesce((
      select json_agg(json_build_object(
        'id', e.id, 'nome', e.nome,
        'usuarios', coalesce((select json_agg(json_build_object('usuario', us.usuario, 'nome', us.nome) order by us.usuario)
                              from rrp_usuarios us where us.escola_id = e.id), '[]'::json),
        'turmas', coalesce((select json_agg(json_build_object(
            'id', t.id, 'nome', t.nome,
            'alunos', coalesce((select json_agg(json_build_object(
                'id', a.id, 'numero', a.numero, 'codigo', a.codigo,
                'vinculado', a.device_id is not null, 'figurinhas', a.figurinhas,
                'simulados', a.simulados, 'pacotes', a.pacotes, 'ultimo_uso', a.ultimo_uso,
                'alerta_aparelho', a.tentativa_outro_aparelho) order by a.numero)
              from rrp_alunos a where a.turma_id = t.id), '[]'::json)) order by t.nome)
          from rrp_turmas t where t.escola_id = e.id), '[]'::json)) order by e.nome)
      from rrp_escolas e where u.perfil = 'secretaria' or e.id = u.escola_id), '[]'::json));
end $$;

create or replace function public.rrp_criar_escola(p_token uuid, p_nome text) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token);
begin
  if u.perfil <> 'secretaria' then return json_build_object('ok', false, 'erro', 'Apenas a Secretaria cadastra escolas.'); end if;
  if length(trim(coalesce(p_nome,''))) < 3 then return json_build_object('ok', false, 'erro', 'Informe o nome da escola.'); end if;
  insert into rrp_escolas(nome) values (trim(p_nome));
  return json_build_object('ok', true);
exception when unique_violation then return json_build_object('ok', false, 'erro', 'Essa escola já está cadastrada.');
end $$;

create or replace function public.rrp_criar_turma(p_token uuid, p_escola uuid, p_nome text, p_alunos int) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token); tid uuid; i int;
begin
  if not (u.perfil = 'secretaria' or u.escola_id = p_escola) then return json_build_object('ok', false, 'erro', 'Sem permissão para esta escola.'); end if;
  if length(trim(coalesce(p_nome,''))) < 1 then return json_build_object('ok', false, 'erro', 'Informe o nome da turma.'); end if;
  if coalesce(p_alunos,0) < 1 or p_alunos > 60 then return json_build_object('ok', false, 'erro', 'Informe de 1 a 60 alunos.'); end if;
  insert into rrp_turmas(escola_id, nome) values (p_escola, trim(p_nome)) returning id into tid;
  for i in 1..p_alunos loop
    insert into rrp_alunos(turma_id, numero, codigo) values (tid, i, rrp_novo_codigo());
  end loop;
  return json_build_object('ok', true, 'turma', tid);
exception when unique_violation then return json_build_object('ok', false, 'erro', 'Já existe uma turma com esse nome nesta escola.');
end $$;

create or replace function public.rrp_adicionar_aluno(p_token uuid, p_turma uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token); n int;
begin
  if not rrp_pode_turma(u, p_turma) then return json_build_object('ok', false, 'erro', 'Sem permissão.'); end if;
  select coalesce(max(numero),0) + 1 into n from rrp_alunos where turma_id = p_turma;
  insert into rrp_alunos(turma_id, numero, codigo) values (p_turma, n, rrp_novo_codigo());
  return json_build_object('ok', true, 'numero', n);
end $$;

create or replace function public.rrp_liberar_aparelho(p_token uuid, p_aluno uuid, p_novo_codigo boolean default false) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token); a rrp_alunos;
begin
  select * into a from rrp_alunos where id = p_aluno;
  if a.id is null or not rrp_pode_turma(u, a.turma_id) then return json_build_object('ok', false, 'erro', 'Sem permissão.'); end if;
  update rrp_alunos set device_id = null, vinculado_em = null, tentativa_outro_aparelho = null,
    codigo = case when p_novo_codigo then rrp_novo_codigo() else codigo end
  where id = a.id;
  return json_build_object('ok', true);
end $$;

create or replace function public.rrp_excluir_turma(p_token uuid, p_turma uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token);
begin
  if not rrp_pode_turma(u, p_turma) then return json_build_object('ok', false, 'erro', 'Sem permissão.'); end if;
  delete from rrp_turmas where id = p_turma;
  return json_build_object('ok', true);
end $$;

create or replace function public.rrp_criar_usuario_escola(p_token uuid, p_escola uuid, p_usuario text, p_nome text, p_senha text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u rrp_usuarios := rrp_sessao(p_token);
begin
  if u.perfil <> 'secretaria' then return json_build_object('ok', false, 'erro', 'Apenas a Secretaria cria logins.'); end if;
  if length(coalesce(p_senha,'')) < 8 then return json_build_object('ok', false, 'erro', 'A senha precisa ter pelo menos 8 caracteres.'); end if;
  if lower(trim(coalesce(p_usuario,''))) !~ '^[a-z0-9._-]{3,40}$' then return json_build_object('ok', false, 'erro', 'Usuário: use de 3 a 40 letras minúsculas, números, ponto, hífen ou sublinhado.'); end if;
  insert into rrp_usuarios(usuario, senha_hash, nome, perfil, escola_id)
  values (lower(trim(p_usuario)), extensions.crypt(p_senha, extensions.gen_salt('bf')), coalesce(nullif(trim(p_nome),''), p_usuario), 'escola', p_escola);
  return json_build_object('ok', true);
exception when unique_violation then return json_build_object('ok', false, 'erro', 'Esse usuário já existe.');
end $$;

-- Somente as funções abaixo ficam acessíveis pela chave pública.
revoke all on function public.rrp_novo_codigo() from public, anon, authenticated;
revoke all on function public.rrp_sessao(uuid) from public, anon, authenticated;
revoke all on function public.rrp_pode_turma(public.rrp_usuarios, uuid) from public, anon, authenticated;
revoke all on function public.rrp_aluno_vincular(text, text) from public, anon, authenticated;
revoke all on function public.rrp_aluno_progresso(text, text, int, int, int) from public, anon, authenticated;
revoke all on function public.rrp_login(text, text) from public, anon, authenticated;
revoke all on function public.rrp_logout(uuid) from public, anon, authenticated;
revoke all on function public.rrp_trocar_senha(uuid, text, text) from public, anon, authenticated;
revoke all on function public.rrp_painel(uuid) from public, anon, authenticated;
revoke all on function public.rrp_criar_escola(uuid, text) from public, anon, authenticated;
revoke all on function public.rrp_criar_turma(uuid, uuid, text, int) from public, anon, authenticated;
revoke all on function public.rrp_adicionar_aluno(uuid, uuid) from public, anon, authenticated;
revoke all on function public.rrp_liberar_aparelho(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.rrp_excluir_turma(uuid, uuid) from public, anon, authenticated;
revoke all on function public.rrp_criar_usuario_escola(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.rrp_aluno_vincular(text, text) to anon, authenticated;
grant execute on function public.rrp_aluno_progresso(text, text, int, int, int) to anon, authenticated;
grant execute on function public.rrp_login(text, text) to anon, authenticated;
grant execute on function public.rrp_logout(uuid) to anon, authenticated;
grant execute on function public.rrp_trocar_senha(uuid, text, text) to anon, authenticated;
grant execute on function public.rrp_painel(uuid) to anon, authenticated;
grant execute on function public.rrp_criar_escola(uuid, text) to anon, authenticated;
grant execute on function public.rrp_criar_turma(uuid, uuid, text, int) to anon, authenticated;
grant execute on function public.rrp_adicionar_aluno(uuid, uuid) to anon, authenticated;
grant execute on function public.rrp_liberar_aparelho(uuid, uuid, boolean) to anon, authenticated;
grant execute on function public.rrp_excluir_turma(uuid, uuid) to anon, authenticated;
grant execute on function public.rrp_criar_usuario_escola(uuid, uuid, text, text, text) to anon, authenticated;

-- ---------- primeiro acesso da Secretaria ----------
-- O login "secretaria" é criado com uma senha aleatória que ninguém conhece.
-- Para definir a sua senha, rode depois, no SQL Editor, trocando o texto:
--   update public.rrp_usuarios set senha_hash = extensions.crypt('SUA-SENHA-AQUI', extensions.gen_salt('bf')) where usuario = 'secretaria';
insert into public.rrp_usuarios(usuario, senha_hash, nome, perfil)
values ('secretaria', extensions.crypt(encode(extensions.gen_random_bytes(24), 'base64'), extensions.gen_salt('bf')), 'Secretaria Municipal de Educação', 'secretaria')
on conflict (usuario) do nothing;


-- ===== origem: PAINEL_PILOTO_v2.sql (cbp_ → rrp_) =====
-- ============================================================
-- PAINEL DO PILOTO — ATUALIZAÇÃO v2 (rode uma vez no SQL Editor,
-- depois do PAINEL_PILOTO.sql)
--  * O progresso nunca diminui no painel (ex.: aluno que reinicia o álbum).
--  * Bloqueio de 15 minutos após 5 senhas erradas seguidas.
-- ============================================================

create table if not exists public.rrp_tentativas (
  usuario text primary key,
  falhas int not null default 0,
  bloqueado_ate timestamptz
);
alter table public.rrp_tentativas enable row level security;
revoke all on public.rrp_tentativas from anon, authenticated;

alter table public.rrp_alunos add column if not exists reinicios int not null default 0;

create or replace function public.rrp_aluno_progresso(p_codigo text, p_device text, p_figurinhas int, p_simulados int, p_pacotes int) returns json
language plpgsql security definer set search_path = public as $$
declare n int; f int := least(greatest(coalesce(p_figurinhas,0),0),50);
begin
  update rrp_alunos set
    reinicios  = reinicios + case when f < figurinhas then 1 else 0 end,
    figurinhas = greatest(figurinhas, f),
    simulados  = greatest(simulados, least(greatest(coalesce(p_simulados,0),0),5)),
    pacotes    = least(greatest(coalesce(p_pacotes,0),0),999),
    ultimo_uso = now()
  where codigo = upper(trim(p_codigo)) and device_id = p_device;
  get diagnostics n = row_count;
  return json_build_object('ok', n = 1);
end $$;

create or replace function public.rrp_login(p_usuario text, p_senha text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u rrp_usuarios; tk uuid; t rrp_tentativas; nome_u text := lower(trim(coalesce(p_usuario,'')));
begin
  select * into t from rrp_tentativas where usuario = nome_u;
  if t.bloqueado_ate is not null and t.bloqueado_ate > now() then
    return json_build_object('ok', false, 'erro', 'Muitas tentativas erradas. Tente de novo em 15 minutos.');
  end if;
  select * into u from rrp_usuarios where usuario = nome_u;
  if u.id is null or u.senha_hash <> extensions.crypt(p_senha, u.senha_hash) then
    insert into rrp_tentativas(usuario, falhas) values (nome_u, 1)
      on conflict (usuario) do update set
        falhas = case when rrp_tentativas.bloqueado_ate is not null and rrp_tentativas.bloqueado_ate <= now() then 1 else rrp_tentativas.falhas + 1 end,
        bloqueado_ate = case when (case when rrp_tentativas.bloqueado_ate is not null and rrp_tentativas.bloqueado_ate <= now() then 1 else rrp_tentativas.falhas + 1 end) >= 5
                             then now() + interval '15 minutes' else null end;
    perform pg_sleep(0.6);
    return json_build_object('ok', false, 'erro', 'Usuário ou senha incorretos.');
  end if;
  delete from rrp_tentativas where usuario = nome_u;
  delete from rrp_sessoes where expira_em < now();
  insert into rrp_sessoes(usuario_id) values (u.id) returning token into tk;
  return json_build_object('ok', true, 'token', tk, 'nome', u.nome, 'perfil', u.perfil);
end $$;

create or replace function public.rrp_painel(p_token uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token);
begin
  return json_build_object(
    'ok', true, 'nome', u.nome, 'perfil', u.perfil,
    'escolas', coalesce((
      select json_agg(json_build_object(
        'id', e.id, 'nome', e.nome,
        'usuarios', coalesce((select json_agg(json_build_object('usuario', us.usuario, 'nome', us.nome) order by us.usuario)
                              from rrp_usuarios us where us.escola_id = e.id), '[]'::json),
        'turmas', coalesce((select json_agg(json_build_object(
            'id', t.id, 'nome', t.nome,
            'alunos', coalesce((select json_agg(json_build_object(
                'id', a.id, 'numero', a.numero, 'codigo', a.codigo,
                'vinculado', a.device_id is not null, 'figurinhas', a.figurinhas,
                'simulados', a.simulados, 'pacotes', a.pacotes, 'ultimo_uso', a.ultimo_uso,
                'reinicios', a.reinicios, 'alerta_aparelho', a.tentativa_outro_aparelho) order by a.numero)
              from rrp_alunos a where a.turma_id = t.id), '[]'::json)) order by t.nome)
          from rrp_turmas t where t.escola_id = e.id), '[]'::json)) order by e.nome)
      from rrp_escolas e where u.perfil = 'secretaria' or e.id = u.escola_id), '[]'::json));
end $$;

revoke all on function public.rrp_aluno_progresso(text, text, int, int, int) from public, anon, authenticated;
revoke all on function public.rrp_login(text, text) from public, anon, authenticated;
revoke all on function public.rrp_painel(uuid) from public, anon, authenticated;
grant execute on function public.rrp_aluno_progresso(text, text, int, int, int) to anon, authenticated;
grant execute on function public.rrp_login(text, text) to anon, authenticated;
grant execute on function public.rrp_painel(uuid) to anon, authenticated;


-- ===== origem: PAINEL_PILOTO_v3.sql (cbp_ → rrp_) =====
-- ============================================================
-- PAINEL DO PILOTO — v3: pesquisas em papel lançadas no painel
-- (anônimas: só turma, tipo e as marcações 1 a 4 de cada folha)
-- ============================================================
create table if not exists public.rrp_pesquisas (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.rrp_turmas(id) on delete cascade,
  tipo text not null check (tipo in ('inicial','final')),
  respostas smallint[] not null,
  lancado_por uuid references public.rrp_usuarios(id) on delete set null,
  criado_em timestamptz not null default now()
);
alter table public.rrp_pesquisas enable row level security;
revoke all on public.rrp_pesquisas from anon, authenticated;

create or replace function public.rrp_lancar_pesquisa(p_token uuid, p_turma uuid, p_tipo text, p_respostas int[]) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token); n int := coalesce(array_length(p_respostas,1),0); x int; nid uuid; total int;
begin
  if not rrp_pode_turma(u, p_turma) then return json_build_object('ok', false, 'erro', 'Sem permissão para esta turma.'); end if;
  if p_tipo not in ('inicial','final') then return json_build_object('ok', false, 'erro', 'Tipo inválido.'); end if;
  if (p_tipo = 'inicial' and n <> 10) or (p_tipo = 'final' and n <> 15) then
    return json_build_object('ok', false, 'erro', case when p_tipo='inicial' then 'A pesquisa inicial tem 10 respostas.' else 'A pesquisa final tem 15 respostas.' end);
  end if;
  foreach x in array p_respostas loop
    if x is not null and (x < 0 or x > 4) then return json_build_object('ok', false, 'erro', 'Use apenas 1, 2, 3, 4 (ou 0 para em branco).'); end if;
  end loop;
  insert into rrp_pesquisas(turma_id, tipo, respostas, lancado_por) values (p_turma, p_tipo, p_respostas::smallint[], u.id) returning id into nid;
  select count(*) into total from rrp_pesquisas where turma_id = p_turma and tipo = p_tipo;
  return json_build_object('ok', true, 'id', nid, 'total', total);
end $$;

create or replace function public.rrp_excluir_pesquisa(p_token uuid, p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token); t uuid;
begin
  select turma_id into t from rrp_pesquisas where id = p_id;
  if t is null or not rrp_pode_turma(u, t) then return json_build_object('ok', false, 'erro', 'Sem permissão.'); end if;
  delete from rrp_pesquisas where id = p_id;
  return json_build_object('ok', true);
end $$;

-- Resumo por turma: para cada pergunta, quantas folhas marcaram 3 ou 4, e quantas responderam
create or replace function public.rrp_pesquisas_resumo(p_token uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token);
begin
  return coalesce((
    select json_agg(json_build_object('turma', g.turma_id, 'tipo', g.tipo, 'folhas', g.folhas,
      'positivas', (select array_agg((select count(*) from rrp_pesquisas p where p.turma_id = g.turma_id and p.tipo = g.tipo and p.respostas[i] >= 3) order by i)
                    from generate_series(1, case when g.tipo = 'inicial' then 10 else 15 end) i),
      'respondidas', (select array_agg((select count(*) from rrp_pesquisas p where p.turma_id = g.turma_id and p.tipo = g.tipo and p.respostas[i] between 1 and 4) order by i)
                    from generate_series(1, case when g.tipo = 'inicial' then 10 else 15 end) i)))
    from (select turma_id, tipo, count(*) as folhas from rrp_pesquisas group by turma_id, tipo) g
    join rrp_turmas t on t.id = g.turma_id
    where u.perfil = 'secretaria' or t.escola_id = u.escola_id), '[]'::json);
end $$;

revoke all on function public.rrp_lancar_pesquisa(uuid, uuid, text, int[]) from public, anon, authenticated;
revoke all on function public.rrp_excluir_pesquisa(uuid, uuid) from public, anon, authenticated;
revoke all on function public.rrp_pesquisas_resumo(uuid) from public, anon, authenticated;
grant execute on function public.rrp_lancar_pesquisa(uuid, uuid, text, int[]) to anon, authenticated;
grant execute on function public.rrp_excluir_pesquisa(uuid, uuid) to anon, authenticated;
grant execute on function public.rrp_pesquisas_resumo(uuid) to anon, authenticated;


-- ===== origem: PAINEL_PILOTO_v4.sql (cbp_ → rrp_) =====
-- ============================================================
-- PAINEL DO PILOTO — v4: pedido de reinício do álbum
-- O aluno pede pelo app; o professor autoriza (ou recusa) no painel;
-- na próxima vez que o app abrir com internet, o aparelho é zerado.
-- Rode este arquivo inteiro no SQL Editor do Supabase (uma vez).
-- ============================================================
alter table public.rrp_alunos add column if not exists reinicio_pedido_em timestamptz;
alter table public.rrp_alunos add column if not exists reinicio_autorizado_em timestamptz;

-- aluno: pede o reinício (só o aparelho vinculado ao código)
create or replace function public.rrp_aluno_pedir_reinicio(p_codigo text, p_device text) returns json
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update rrp_alunos set reinicio_pedido_em = now(), reinicio_autorizado_em = null
   where codigo = upper(trim(p_codigo)) and device_id = p_device;
  get diagnostics n = row_count;
  return json_build_object('ok', n = 1);
end $$;

-- aluno: consulta se o professor já respondeu
create or replace function public.rrp_aluno_reinicio_status(p_codigo text, p_device text) returns json
language plpgsql security definer set search_path = public as $$
declare a rrp_alunos;
begin
  select * into a from rrp_alunos where codigo = upper(trim(p_codigo)) and device_id = p_device;
  if a.id is null then return json_build_object('ok', false); end if;
  return json_build_object('ok', true, 'pedido', a.reinicio_pedido_em is not null, 'autorizado', a.reinicio_autorizado_em is not null);
end $$;

-- aluno: avisa que o aparelho já foi zerado
create or replace function public.rrp_aluno_reinicio_feito(p_codigo text, p_device text) returns json
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update rrp_alunos set reinicio_pedido_em = null, reinicio_autorizado_em = null,
         figurinhas = 0, simulados = 0, pacotes = 0, ultimo_uso = now()
   where codigo = upper(trim(p_codigo)) and device_id = p_device and reinicio_autorizado_em is not null;
  get diagnostics n = row_count;
  return json_build_object('ok', n = 1);
end $$;

-- painel: lista os pedidos da escola (ou de todas, para a Secretaria)
create or replace function public.rrp_pedidos_reinicio(p_token uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token);
begin
  return coalesce((
    select json_agg(json_build_object('id', a.id, 'numero', a.numero, 'codigo', a.codigo, 'figurinhas', a.figurinhas,
             'turma', t.nome, 'escola', e.nome, 'pedido_em', a.reinicio_pedido_em,
             'autorizado', a.reinicio_autorizado_em is not null) order by a.reinicio_pedido_em)
      from rrp_alunos a join rrp_turmas t on t.id = a.turma_id join rrp_escolas e on e.id = t.escola_id
     where a.reinicio_pedido_em is not null and (u.perfil = 'secretaria' or t.escola_id = u.escola_id)), '[]'::json);
end $$;

-- painel: autoriza (true) ou recusa (false)
create or replace function public.rrp_responder_reinicio(p_token uuid, p_aluno uuid, p_autorizar boolean) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token); a rrp_alunos;
begin
  select * into a from rrp_alunos where id = p_aluno;
  if a.id is null or not rrp_pode_turma(u, a.turma_id) then return json_build_object('ok', false, 'erro', 'Sem permissão.'); end if;
  if a.reinicio_pedido_em is null then return json_build_object('ok', false, 'erro', 'Esse pedido não existe mais.'); end if;
  if p_autorizar then update rrp_alunos set reinicio_autorizado_em = now() where id = a.id;
  else update rrp_alunos set reinicio_pedido_em = null, reinicio_autorizado_em = null where id = a.id; end if;
  return json_build_object('ok', true);
end $$;

revoke all on function public.rrp_aluno_pedir_reinicio(text, text) from public, anon, authenticated;
revoke all on function public.rrp_aluno_reinicio_status(text, text) from public, anon, authenticated;
revoke all on function public.rrp_aluno_reinicio_feito(text, text) from public, anon, authenticated;
revoke all on function public.rrp_pedidos_reinicio(uuid) from public, anon, authenticated;
revoke all on function public.rrp_responder_reinicio(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.rrp_aluno_pedir_reinicio(text, text) to anon, authenticated;
grant execute on function public.rrp_aluno_reinicio_status(text, text) to anon, authenticated;
grant execute on function public.rrp_aluno_reinicio_feito(text, text) to anon, authenticated;
grant execute on function public.rrp_pedidos_reinicio(uuid) to anon, authenticated;
grant execute on function public.rrp_responder_reinicio(uuid, uuid, boolean) to anon, authenticated;


-- ===== origem: PAINEL_PILOTO_v5.sql (cbp_ → rrp_) =====
-- ============================================================
-- PAINEL DO PILOTO — v5: histórico dos reinícios
-- Antes de zerar, o aparelho manda uma cópia do progresso, que fica guardada no painel.
-- ============================================================
alter table public.rrp_alunos add column if not exists reinicio_autorizado_por uuid references public.rrp_usuarios(id) on delete set null;

create table if not exists public.rrp_reinicios (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references public.rrp_alunos(id) on delete cascade,
  figurinhas int not null default 0,
  simulados int not null default 0,
  pacotes int not null default 0,
  ultimo_uso timestamptz,
  pedido_em timestamptz,
  autorizado_em timestamptz,
  autorizado_por uuid references public.rrp_usuarios(id) on delete set null,
  feito_em timestamptz not null default now(),
  copia jsonb
);
alter table public.rrp_reinicios enable row level security;
revoke all on public.rrp_reinicios from anon, authenticated;

create or replace function public.rrp_responder_reinicio(p_token uuid, p_aluno uuid, p_autorizar boolean) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token); a rrp_alunos;
begin
  select * into a from rrp_alunos where id = p_aluno;
  if a.id is null or not rrp_pode_turma(u, a.turma_id) then return json_build_object('ok', false, 'erro', 'Sem permissão.'); end if;
  if a.reinicio_pedido_em is null then return json_build_object('ok', false, 'erro', 'Esse pedido não existe mais.'); end if;
  if p_autorizar then update rrp_alunos set reinicio_autorizado_em = now(), reinicio_autorizado_por = u.id where id = a.id;
  else update rrp_alunos set reinicio_pedido_em = null, reinicio_autorizado_em = null, reinicio_autorizado_por = null where id = a.id; end if;
  return json_build_object('ok', true);
end $$;

-- o aparelho confirma o reinício e manda a cópia do progresso (guardada antes de zerar)
drop function if exists public.rrp_aluno_reinicio_feito(text, text);
create or replace function public.rrp_aluno_reinicio_feito(p_codigo text, p_device text, p_copia jsonb default null) returns json
language plpgsql security definer set search_path = public as $$
declare a rrp_alunos;
begin
  select * into a from rrp_alunos where codigo = upper(trim(p_codigo)) and device_id = p_device and reinicio_autorizado_em is not null;
  if a.id is null then return json_build_object('ok', false); end if;
  insert into rrp_reinicios(aluno_id, figurinhas, simulados, pacotes, ultimo_uso, pedido_em, autorizado_em, autorizado_por, copia)
  values (a.id, a.figurinhas, a.simulados, a.pacotes, a.ultimo_uso, a.reinicio_pedido_em, a.reinicio_autorizado_em, a.reinicio_autorizado_por,
          case when p_copia is not null and octet_length(p_copia::text) <= 800000 then p_copia else null end);
  update rrp_alunos set reinicio_pedido_em = null, reinicio_autorizado_em = null, reinicio_autorizado_por = null,
         figurinhas = 0, simulados = 0, pacotes = 0, ultimo_uso = now()
   where id = a.id;
  return json_build_object('ok', true);
end $$;

-- painel: histórico dos reinícios (sem a cópia completa, para ficar leve)
create or replace function public.rrp_historico_reinicios(p_token uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token);
begin
  return coalesce((
    select json_agg(json_build_object('id', r.id, 'aluno', a.id, 'numero', a.numero, 'codigo', a.codigo, 'turma', t.nome, 'escola', e.nome,
             'figurinhas', r.figurinhas, 'simulados', r.simulados, 'pacotes', r.pacotes, 'ultimo_uso', r.ultimo_uso,
             'pedido_em', r.pedido_em, 'feito_em', r.feito_em, 'autorizado_por', us.nome, 'tem_copia', r.copia is not null) order by r.feito_em desc)
      from rrp_reinicios r join rrp_alunos a on a.id = r.aluno_id join rrp_turmas t on t.id = a.turma_id join rrp_escolas e on e.id = t.escola_id
      left join rrp_usuarios us on us.id = r.autorizado_por
     where u.perfil = 'secretaria' or t.escola_id = u.escola_id), '[]'::json);
end $$;

-- painel: baixar a cópia completa de um reinício
create or replace function public.rrp_copia_reinicio(p_token uuid, p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token); r rrp_reinicios; a rrp_alunos;
begin
  select * into r from rrp_reinicios where id = p_id;
  select * into a from rrp_alunos where id = r.aluno_id;
  if r.id is null or not rrp_pode_turma(u, a.turma_id) then return json_build_object('ok', false, 'erro', 'Sem permissão.'); end if;
  return json_build_object('ok', true, 'copia', r.copia);
end $$;

revoke all on function public.rrp_aluno_reinicio_feito(text, text, jsonb) from public, anon, authenticated;
revoke all on function public.rrp_historico_reinicios(uuid) from public, anon, authenticated;
revoke all on function public.rrp_copia_reinicio(uuid, uuid) from public, anon, authenticated;
revoke all on function public.rrp_responder_reinicio(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.rrp_aluno_reinicio_feito(text, text, jsonb) to anon, authenticated;
grant execute on function public.rrp_historico_reinicios(uuid) to anon, authenticated;
grant execute on function public.rrp_copia_reinicio(uuid, uuid) to anon, authenticated;
grant execute on function public.rrp_responder_reinicio(uuid, uuid, boolean) to anon, authenticated;



-- ===== Logins e escolas: os mesmos do painel do álbum Combate ao Bullying =====
insert into public.rrp_escolas(id, nome, criado_em)
  select id, nome, criado_em from public.cbp_escolas on conflict do nothing;
insert into public.rrp_usuarios(id, usuario, senha_hash, nome, perfil, escola_id)
  select id, usuario, senha_hash, nome, perfil, escola_id from public.cbp_usuarios
  on conflict (usuario) do update set senha_hash = excluded.senha_hash, nome = excluded.nome, perfil = excluded.perfil, escola_id = excluded.escola_id;

notify pgrst, 'reload schema';
