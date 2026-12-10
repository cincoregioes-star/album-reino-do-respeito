-- ============================================================
-- Reino do Respeito — painéis por perfil (admin, secretaria, coordenador, professor)
-- Secretaria: vê todas as escolas, só leitura.
-- Coordenador: gerencia a própria escola (turmas, professores, códigos).
-- Professor: acompanha e opera só as turmas vinculadas a ele.
-- Admin: suporte e configuração de toda a rede.
-- ============================================================

-- ---------- estrutura ----------
alter table rrp_usuarios drop constraint if exists rrp_usuarios_perfil_check;
update rrp_usuarios set perfil = 'coordenador' where perfil = 'escola';
alter table rrp_usuarios add constraint rrp_usuarios_perfil_check check (perfil in ('admin','secretaria','coordenador','professor'));
alter table rrp_usuarios add column if not exists ativo boolean not null default true;

alter table rrp_turmas add column if not exists ano_letivo int not null default 2027;
alter table rrp_turmas drop constraint if exists rrp_turmas_escola_id_nome_key;
alter table rrp_turmas add constraint rrp_turmas_escola_ano_nome_key unique (escola_id, ano_letivo, nome);

alter table rrp_alunos add column if not exists fases int not null default 0;
alter table rrp_alunos add column if not exists estrelas int not null default 0;
alter table rrp_reinicios add column if not exists fases int not null default 0;
alter table rrp_reinicios add column if not exists estrelas int not null default 0;

create table if not exists rrp_professor_turmas (
  usuario_id uuid not null references rrp_usuarios(id) on delete cascade,
  turma_id uuid not null references rrp_turmas(id) on delete cascade,
  primary key (usuario_id, turma_id)
);
alter table rrp_professor_turmas enable row level security;

-- ---------- permissões ----------
create or replace function rrp_ve_turma(u rrp_usuarios, p_turma uuid) returns boolean
language sql security definer set search_path = public as $$
  select u.perfil in ('admin','secretaria')
      or (u.perfil = 'coordenador' and exists (select 1 from rrp_turmas t where t.id = p_turma and t.escola_id = u.escola_id))
      or (u.perfil = 'professor' and exists (select 1 from rrp_professor_turmas pt where pt.usuario_id = u.id and pt.turma_id = p_turma));
$$;

-- pode ALTERAR a turma (a Secretaria só lê)
create or replace function rrp_pode_turma(u rrp_usuarios, p_turma uuid) returns boolean
language sql security definer set search_path = public as $$
  select u.perfil = 'admin'
      or (u.perfil = 'coordenador' and exists (select 1 from rrp_turmas t where t.id = p_turma and t.escola_id = u.escola_id))
      or (u.perfil = 'professor' and exists (select 1 from rrp_professor_turmas pt where pt.usuario_id = u.id and pt.turma_id = p_turma));
$$;

create or replace function rrp_sessao(p_token uuid) returns rrp_usuarios
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios;
begin
  select us.* into u from rrp_sessoes s join rrp_usuarios us on us.id = s.usuario_id
   where s.token = p_token and s.expira_em > now() and us.ativo;
  if u.id is null then raise exception 'sessao_invalida'; end if;
  return u;
end $$;

create or replace function rrp_login(p_usuario text, p_senha text) returns json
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
  if not u.ativo then return json_build_object('ok', false, 'erro', 'Este login está desativado. Procure a coordenação do projeto.'); end if;
  delete from rrp_tentativas where usuario = nome_u;
  delete from rrp_sessoes where expira_em < now();
  insert into rrp_sessoes(usuario_id) values (u.id) returning token into tk;
  return json_build_object('ok', true, 'token', tk, 'nome', u.nome, 'perfil', u.perfil);
end $$;

-- ---------- painel ----------
create or replace function rrp_painel(p_token uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token); gere_usuarios boolean := u.perfil in ('admin','coordenador');
begin
  return json_build_object(
    'ok', true, 'id', u.id, 'nome', u.nome, 'usuario', u.usuario, 'perfil', u.perfil, 'escola_id', u.escola_id,
    'rede', case when u.perfil = 'admin' then coalesce((select json_agg(json_build_object('id', x.id, 'usuario', x.usuario, 'nome', x.nome, 'perfil', x.perfil, 'ativo', x.ativo) order by x.perfil, x.usuario)
                  from rrp_usuarios x where x.escola_id is null), '[]'::json) else '[]'::json end,
    'escolas', coalesce((
      select json_agg(json_build_object(
        'id', e.id, 'nome', e.nome,
        'usuarios', case when gere_usuarios then coalesce((select json_agg(json_build_object('id', us.id, 'usuario', us.usuario, 'nome', us.nome, 'perfil', us.perfil, 'ativo', us.ativo,
                         'turmas', coalesce((select json_agg(pt.turma_id) from rrp_professor_turmas pt where pt.usuario_id = us.id), '[]'::json)) order by us.perfil, us.usuario)
                              from rrp_usuarios us where us.escola_id = e.id), '[]'::json) else '[]'::json end,
        'turmas', coalesce((select json_agg(json_build_object(
            'id', t.id, 'nome', t.nome, 'ano', t.ano_letivo,
            'professores', coalesce((select json_agg(p.nome order by p.nome) from rrp_professor_turmas pt join rrp_usuarios p on p.id = pt.usuario_id where pt.turma_id = t.id), '[]'::json),
            'alunos', coalesce((select json_agg(json_build_object(
                'id', a.id, 'numero', a.numero, 'codigo', a.codigo,
                'vinculado', a.device_id is not null, 'figurinhas', a.figurinhas,
                'simulados', a.simulados, 'pacotes', a.pacotes, 'fases', a.fases, 'estrelas', a.estrelas, 'ultimo_uso', a.ultimo_uso,
                'reinicios', a.reinicios, 'alerta_aparelho', a.tentativa_outro_aparelho) order by a.numero)
              from rrp_alunos a where a.turma_id = t.id), '[]'::json)) order by t.ano_letivo desc, t.nome)
          from rrp_turmas t where t.escola_id = e.id and rrp_ve_turma(u, t.id)), '[]'::json)) order by e.nome)
      from rrp_escolas e
     where u.perfil in ('admin','secretaria') or e.id = u.escola_id), '[]'::json));
end $$;

-- ---------- cadastros ----------
create or replace function rrp_criar_escola(p_token uuid, p_nome text) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token);
begin
  if u.perfil <> 'admin' then return json_build_object('ok', false, 'erro', 'Apenas o administrador cadastra escolas.'); end if;
  if length(trim(coalesce(p_nome,''))) < 3 then return json_build_object('ok', false, 'erro', 'Informe o nome da escola.'); end if;
  insert into rrp_escolas(nome) values (trim(p_nome));
  return json_build_object('ok', true);
exception when unique_violation then return json_build_object('ok', false, 'erro', 'Essa escola já está cadastrada.');
end $$;

drop function if exists rrp_criar_turma(uuid, uuid, text, integer);
create or replace function rrp_criar_turma(p_token uuid, p_escola uuid, p_nome text, p_alunos integer, p_ano integer default 2027) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token); tid uuid; i int;
begin
  if not (u.perfil = 'admin' or (u.perfil = 'coordenador' and u.escola_id = p_escola)) then return json_build_object('ok', false, 'erro', 'Apenas a coordenação da escola ou o administrador criam turmas.'); end if;
  if length(trim(coalesce(p_nome,''))) < 1 then return json_build_object('ok', false, 'erro', 'Informe o nome da turma.'); end if;
  if coalesce(p_alunos,0) < 1 or p_alunos > 60 then return json_build_object('ok', false, 'erro', 'Informe de 1 a 60 alunos.'); end if;
  if coalesce(p_ano,0) < 2026 or p_ano > 2100 then return json_build_object('ok', false, 'erro', 'Ano letivo inválido.'); end if;
  insert into rrp_turmas(escola_id, nome, ano_letivo) values (p_escola, trim(p_nome), p_ano) returning id into tid;
  for i in 1..p_alunos loop
    insert into rrp_alunos(turma_id, numero, codigo) values (tid, i, rrp_novo_codigo());
  end loop;
  return json_build_object('ok', true, 'turma', tid);
exception when unique_violation then return json_build_object('ok', false, 'erro', 'Já existe uma turma com esse nome nesta escola e neste ano.');
end $$;

create or replace function rrp_excluir_turma(p_token uuid, p_turma uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token);
begin
  if not (u.perfil = 'admin' or (u.perfil = 'coordenador' and rrp_pode_turma(u, p_turma))) then return json_build_object('ok', false, 'erro', 'Apenas a coordenação da escola ou o administrador excluem turmas.'); end if;
  delete from rrp_turmas where id = p_turma;
  return json_build_object('ok', true);
end $$;

drop function if exists rrp_criar_usuario_escola(uuid, uuid, text, text, text);
create or replace function rrp_criar_usuario(p_token uuid, p_perfil text, p_escola uuid, p_usuario text, p_nome text, p_senha text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u rrp_usuarios := rrp_sessao(p_token); esc uuid := p_escola;
begin
  if p_perfil not in ('admin','secretaria','coordenador','professor') then return json_build_object('ok', false, 'erro', 'Perfil inválido.'); end if;
  if u.perfil = 'coordenador' then
    if p_perfil <> 'professor' then return json_build_object('ok', false, 'erro', 'A coordenação cria apenas logins de professor.'); end if;
    esc := u.escola_id;
  elsif u.perfil <> 'admin' then
    return json_build_object('ok', false, 'erro', 'Sem permissão para criar logins.');
  end if;
  if p_perfil in ('admin','secretaria') then esc := null;
  elsif esc is null then return json_build_object('ok', false, 'erro', 'Escolha a escola.'); end if;
  if length(coalesce(p_senha,'')) < 8 then return json_build_object('ok', false, 'erro', 'A senha precisa ter pelo menos 8 caracteres.'); end if;
  if lower(trim(coalesce(p_usuario,''))) !~ '^[a-z0-9._-]{3,40}$' then return json_build_object('ok', false, 'erro', 'Usuário: use de 3 a 40 letras minúsculas, números, ponto, hífen ou sublinhado.'); end if;
  insert into rrp_usuarios(usuario, senha_hash, nome, perfil, escola_id)
  values (lower(trim(p_usuario)), extensions.crypt(p_senha, extensions.gen_salt('bf')), coalesce(nullif(trim(p_nome),''), lower(trim(p_usuario))), p_perfil, esc);
  return json_build_object('ok', true);
exception when unique_violation then return json_build_object('ok', false, 'erro', 'Esse usuário já existe.');
end $$;

-- quem pode gerenciar o login p_alvo
create or replace function rrp_gere_usuario(u rrp_usuarios, p_alvo uuid) returns boolean
language sql security definer set search_path = public as $$
  select u.id <> p_alvo and (u.perfil = 'admin'
      or (u.perfil = 'coordenador' and exists (select 1 from rrp_usuarios x where x.id = p_alvo and x.perfil = 'professor' and x.escola_id = u.escola_id)));
$$;

create or replace function rrp_usuario_turma(p_token uuid, p_usuario uuid, p_turma uuid, p_ligar boolean) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token); x rrp_usuarios;
begin
  select * into x from rrp_usuarios where id = p_usuario;
  if x.id is null or x.perfil <> 'professor' or not rrp_gere_usuario(u, x.id) then return json_build_object('ok', false, 'erro', 'Sem permissão.'); end if;
  if not exists (select 1 from rrp_turmas t where t.id = p_turma and t.escola_id = x.escola_id) then return json_build_object('ok', false, 'erro', 'A turma é de outra escola.'); end if;
  if p_ligar then insert into rrp_professor_turmas(usuario_id, turma_id) values (x.id, p_turma) on conflict do nothing;
  else delete from rrp_professor_turmas where usuario_id = x.id and turma_id = p_turma; end if;
  return json_build_object('ok', true);
end $$;

create or replace function rrp_usuario_ativo(p_token uuid, p_usuario uuid, p_ativo boolean) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token);
begin
  if not rrp_gere_usuario(u, p_usuario) then return json_build_object('ok', false, 'erro', 'Sem permissão.'); end if;
  update rrp_usuarios set ativo = p_ativo where id = p_usuario;
  if not p_ativo then delete from rrp_sessoes where usuario_id = p_usuario; end if;
  return json_build_object('ok', true);
end $$;

create or replace function rrp_redefinir_senha(p_token uuid, p_usuario uuid, p_senha text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u rrp_usuarios := rrp_sessao(p_token);
begin
  if not rrp_gere_usuario(u, p_usuario) then return json_build_object('ok', false, 'erro', 'Sem permissão.'); end if;
  if length(coalesce(p_senha,'')) < 8 then return json_build_object('ok', false, 'erro', 'A senha precisa ter pelo menos 8 caracteres.'); end if;
  update rrp_usuarios set senha_hash = extensions.crypt(p_senha, extensions.gen_salt('bf')) where id = p_usuario;
  delete from rrp_sessoes where usuario_id = p_usuario;
  return json_build_object('ok', true);
end $$;

create or replace function rrp_excluir_usuario(p_token uuid, p_usuario uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token);
begin
  if not rrp_gere_usuario(u, p_usuario) then return json_build_object('ok', false, 'erro', 'Sem permissão.'); end if;
  delete from rrp_usuarios where id = p_usuario;
  return json_build_object('ok', true);
end $$;

-- ---------- leituras com o novo escopo ----------
create or replace function rrp_pedidos_reinicio(p_token uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token);
begin
  return coalesce((
    select json_agg(json_build_object('id', a.id, 'numero', a.numero, 'codigo', a.codigo, 'figurinhas', a.figurinhas, 'fases', a.fases,
             'turma', t.nome, 'escola', e.nome, 'pedido_em', a.reinicio_pedido_em,
             'autorizado', a.reinicio_autorizado_em is not null, 'pode', rrp_pode_turma(u, t.id)) order by a.reinicio_pedido_em)
      from rrp_alunos a join rrp_turmas t on t.id = a.turma_id join rrp_escolas e on e.id = t.escola_id
     where a.reinicio_pedido_em is not null and rrp_ve_turma(u, t.id)), '[]'::json);
end $$;

create or replace function rrp_historico_reinicios(p_token uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token);
begin
  return coalesce((
    select json_agg(json_build_object('id', r.id, 'aluno', a.id, 'numero', a.numero, 'codigo', a.codigo, 'turma', t.nome, 'escola', e.nome,
             'figurinhas', r.figurinhas, 'simulados', r.simulados, 'pacotes', r.pacotes, 'fases', r.fases, 'ultimo_uso', r.ultimo_uso,
             'pedido_em', r.pedido_em, 'feito_em', r.feito_em, 'autorizado_por', us.nome, 'tem_copia', r.copia is not null) order by r.feito_em desc)
      from rrp_reinicios r join rrp_alunos a on a.id = r.aluno_id join rrp_turmas t on t.id = a.turma_id join rrp_escolas e on e.id = t.escola_id
      left join rrp_usuarios us on us.id = r.autorizado_por
     where rrp_ve_turma(u, t.id)), '[]'::json);
end $$;

create or replace function rrp_copia_reinicio(p_token uuid, p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token); r rrp_reinicios; a rrp_alunos;
begin
  select * into r from rrp_reinicios where id = p_id;
  select * into a from rrp_alunos where id = r.aluno_id;
  if r.id is null or not rrp_ve_turma(u, a.turma_id) then return json_build_object('ok', false, 'erro', 'Sem permissão.'); end if;
  return json_build_object('ok', true, 'copia', r.copia);
end $$;

create or replace function rrp_pesquisas_resumo(p_token uuid) returns json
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
    where rrp_ve_turma(u, g.turma_id)), '[]'::json);
end $$;

create or replace function rrp_respostas_resumo(p_token uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token);
begin
  return coalesce((
    select json_agg(json_build_object('turma', r.turma_id, 'q', r.qid, 'a', r.acertos, 'e', r.erros))
      from rrp_respostas r where rrp_ve_turma(u, r.turma_id)), '[]'::json);
end $$;

create or replace function rrp_relatos(p_token uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token);
begin
  return coalesce((
    select json_agg(json_build_object('id', r.id, 'escola', e.nome, 'turma', t.nome, 'aluno', a.id, 'numero', a.numero, 'codigo', a.codigo,
             'contexto', r.contexto, 'tipos', r.tipos, 'onde', r.onde,
             'texto', r.texto, 'data_fato', r.data_fato, 'status', r.status, 'nota', r.nota, 'criado_em', r.criado_em, 'concluido_em', r.concluido_em,
             'concluido_por', us.nome) order by (r.status = 'concluido'), r.criado_em desc)
      from rrp_relatos r join rrp_turmas t on t.id = r.turma_id join rrp_escolas e on e.id = t.escola_id
      left join rrp_alunos a on a.id = r.aluno_id
      left join rrp_usuarios us on us.id = r.concluido_por
     where rrp_ve_turma(u, t.id)), '[]'::json);
end $$;

-- ---------- app do aluno: progresso do game ----------
drop function if exists rrp_aluno_progresso(text, text, integer, integer, integer);
create or replace function rrp_aluno_progresso(p_codigo text, p_device text, p_figurinhas integer, p_simulados integer, p_pacotes integer,
                                               p_fases integer default null, p_estrelas integer default null) returns json
language plpgsql security definer set search_path = public as $$
declare n int; f int := least(greatest(coalesce(p_figurinhas,0),0),50);
begin
  update rrp_alunos set
    reinicios  = reinicios + case when f < figurinhas then 1 else 0 end,
    figurinhas = greatest(figurinhas, f),
    simulados  = greatest(simulados, least(greatest(coalesce(p_simulados,0),0),5)),
    pacotes    = least(greatest(coalesce(p_pacotes,0),0),999),
    fases      = greatest(fases, least(greatest(coalesce(p_fases,0),0),50)),
    estrelas   = greatest(estrelas, least(greatest(coalesce(p_estrelas,0),0),150)),
    ultimo_uso = now()
  where codigo = upper(trim(p_codigo)) and device_id = p_device;
  get diagnostics n = row_count;
  return json_build_object('ok', n = 1);
end $$;

create or replace function rrp_aluno_reinicio_feito(p_codigo text, p_device text, p_copia jsonb default null) returns json
language plpgsql security definer set search_path = public as $$
declare a rrp_alunos;
begin
  select * into a from rrp_alunos where codigo = upper(trim(p_codigo)) and device_id = p_device and reinicio_autorizado_em is not null;
  if a.id is null then return json_build_object('ok', false); end if;
  insert into rrp_reinicios(aluno_id, figurinhas, simulados, pacotes, fases, estrelas, ultimo_uso, pedido_em, autorizado_em, autorizado_por, copia)
  values (a.id, a.figurinhas, a.simulados, a.pacotes, a.fases, a.estrelas, a.ultimo_uso, a.reinicio_pedido_em, a.reinicio_autorizado_em, a.reinicio_autorizado_por,
          case when p_copia is not null and octet_length(p_copia::text) <= 800000 then p_copia else null end);
  update rrp_alunos set reinicio_pedido_em = null, reinicio_autorizado_em = null, reinicio_autorizado_por = null,
         figurinhas = 0, simulados = 0, pacotes = 0, fases = 0, estrelas = 0, ultimo_uso = now()
   where id = a.id;
  return json_build_object('ok', true);
end $$;

-- ---------- acesso pela API ----------
revoke all on function rrp_ve_turma(rrp_usuarios, uuid) from public, anon, authenticated;
revoke all on function rrp_pode_turma(rrp_usuarios, uuid) from public, anon, authenticated;
revoke all on function rrp_gere_usuario(rrp_usuarios, uuid) from public, anon, authenticated;
revoke all on function rrp_sessao(uuid) from public, anon, authenticated;
grant execute on function rrp_login(text, text), rrp_painel(uuid), rrp_criar_escola(uuid, text),
  rrp_criar_turma(uuid, uuid, text, integer, integer), rrp_excluir_turma(uuid, uuid),
  rrp_criar_usuario(uuid, text, uuid, text, text, text), rrp_usuario_turma(uuid, uuid, uuid, boolean),
  rrp_usuario_ativo(uuid, uuid, boolean), rrp_redefinir_senha(uuid, uuid, text), rrp_excluir_usuario(uuid, uuid),
  rrp_pedidos_reinicio(uuid), rrp_historico_reinicios(uuid), rrp_copia_reinicio(uuid, uuid), rrp_pesquisas_resumo(uuid),
  rrp_respostas_resumo(uuid), rrp_relatos(uuid),
  rrp_aluno_progresso(text, text, integer, integer, integer, integer, integer), rrp_aluno_reinicio_feito(text, text, jsonb)
  to anon, authenticated;
