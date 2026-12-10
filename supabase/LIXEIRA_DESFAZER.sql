-- ============================================================
-- Reino do Respeito — Lixeira e histórico de ações (desfazer em até 30 dias)
-- Toda ação que apaga ou troca informação guarda uma cópia aqui antes.
-- Quem tem permissão sobre a escola/turma pode desfazer até a data de validade.
-- Depois de 30 dias a cópia é apagada para sempre.
-- ============================================================

create table if not exists rrp_lixeira (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('turma','usuario','codigo','aparelho','pesquisa','relato','reinicio')),
  escola_id uuid references rrp_escolas(id) on delete cascade,
  turma_id uuid,
  aluno_id uuid,
  resumo text not null,
  dados jsonb,
  feito_por uuid references rrp_usuarios(id) on delete set null,
  feito_por_nome text,
  feito_em timestamptz not null default now(),
  expira_em timestamptz not null default now() + interval '30 days',
  desfeito_em timestamptz,
  desfeito_por_nome text
);
alter table rrp_lixeira enable row level security;
create index if not exists rrp_lixeira_escola on rrp_lixeira(escola_id);

create or replace function rrp_lixeira_add(u rrp_usuarios, p_tipo text, p_escola uuid, p_turma uuid, p_aluno uuid, p_resumo text, p_dados jsonb) returns void
language sql security definer set search_path = public as $$
  insert into rrp_lixeira(tipo, escola_id, turma_id, aluno_id, resumo, dados, feito_por, feito_por_nome)
  values (p_tipo, p_escola, p_turma, p_aluno, p_resumo, p_dados, u.id, u.nome);
$$;

-- tira de um jsonb (lista) as referências a logins que não existem mais
create or replace function rrp_sem_usuario_inexistente(p_lista jsonb, p_campo text) returns jsonb
language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(case when e ? p_campo and e->>p_campo is not null
           and not exists (select 1 from rrp_usuarios x where x.id = (e->>p_campo)::uuid) then e - p_campo else e end), '[]'::jsonb)
  from jsonb_array_elements(coalesce(p_lista, '[]'::jsonb)) e;
$$;

-- ---------- excluir turma (guarda tudo da turma) ----------
create or replace function rrp_excluir_turma(p_token uuid, p_turma uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token); t rrp_turmas; d jsonb; n int;
begin
  if not (u.perfil = 'admin' or (u.perfil = 'coordenador' and rrp_pode_turma(u, p_turma))) then return json_build_object('ok', false, 'erro', 'Apenas a coordenação da escola ou o administrador excluem turmas.'); end if;
  select * into t from rrp_turmas where id = p_turma;
  if t.id is null then return json_build_object('ok', false, 'erro', 'Turma não encontrada.'); end if;
  select count(*) into n from rrp_alunos where turma_id = t.id;
  d := jsonb_build_object(
    'turma', to_jsonb(t),
    'alunos', coalesce((select jsonb_agg(to_jsonb(a)) from rrp_alunos a where a.turma_id = t.id), '[]'),
    'pesquisas', coalesce((select jsonb_agg(to_jsonb(p)) from rrp_pesquisas p where p.turma_id = t.id), '[]'),
    'respostas', coalesce((select jsonb_agg(to_jsonb(r)) from rrp_respostas r where r.turma_id = t.id), '[]'),
    'relatos', coalesce((select jsonb_agg(to_jsonb(r)) from rrp_relatos r where r.turma_id = t.id), '[]'),
    'reinicios', coalesce((select jsonb_agg(to_jsonb(r)) from rrp_reinicios r join rrp_alunos a on a.id = r.aluno_id where a.turma_id = t.id), '[]'),
    'professores', coalesce((select jsonb_agg(to_jsonb(pt)) from rrp_professor_turmas pt where pt.turma_id = t.id), '[]'));
  perform rrp_lixeira_add(u, 'turma', t.escola_id, t.id, null, format('Turma "%s" (%s) excluída, com %s aluno(s)', t.nome, t.ano_letivo, n), d);
  delete from rrp_turmas where id = t.id;
  return json_build_object('ok', true);
end $$;

-- ---------- excluir login ----------
create or replace function rrp_excluir_usuario(p_token uuid, p_usuario uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token); x rrp_usuarios;
begin
  if not rrp_gere_usuario(u, p_usuario) then return json_build_object('ok', false, 'erro', 'Sem permissão.'); end if;
  select * into x from rrp_usuarios where id = p_usuario;
  perform rrp_lixeira_add(u, 'usuario', x.escola_id, null, null,
    format('Login "%s" (%s) excluído', x.usuario, case x.perfil when 'professor' then 'Professor(a)' when 'coordenador' then 'Coordenação' when 'secretaria' then 'Secretaria' else 'Administrador' end),
    jsonb_build_object('usuario', to_jsonb(x), 'turmas', coalesce((select jsonb_agg(turma_id) from rrp_professor_turmas where usuario_id = x.id), '[]')));
  delete from rrp_usuarios where id = p_usuario;
  return json_build_object('ok', true);
end $$;

-- ---------- liberar celular / novo código ----------
create or replace function rrp_liberar_aparelho(p_token uuid, p_aluno uuid, p_novo_codigo boolean default false) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token); a rrp_alunos; t rrp_turmas;
begin
  select * into a from rrp_alunos where id = p_aluno;
  if a.id is null or not rrp_pode_turma(u, a.turma_id) then return json_build_object('ok', false, 'erro', 'Sem permissão.'); end if;
  select * into t from rrp_turmas where id = a.turma_id;
  perform rrp_lixeira_add(u, case when p_novo_codigo then 'codigo' else 'aparelho' end, t.escola_id, t.id, a.id,
    case when p_novo_codigo then format('Novo código para o aluno nº %s da turma %s (código antigo: %s)', lpad(a.numero::text, 2, '0'), t.nome, a.codigo)
         else format('Celular liberado do aluno nº %s da turma %s', lpad(a.numero::text, 2, '0'), t.nome) end,
    jsonb_build_object('codigo', a.codigo, 'device_id', a.device_id, 'vinculado_em', a.vinculado_em, 'tentativa_outro_aparelho', a.tentativa_outro_aparelho));
  update rrp_alunos set device_id = null, vinculado_em = null, tentativa_outro_aparelho = null,
    codigo = case when p_novo_codigo then rrp_novo_codigo() else codigo end
  where id = a.id;
  return json_build_object('ok', true);
end $$;

-- ---------- excluir folha de pesquisa ----------
create or replace function rrp_excluir_pesquisa(p_token uuid, p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token); p rrp_pesquisas; t rrp_turmas;
begin
  select * into p from rrp_pesquisas where id = p_id;
  if p.id is null or not rrp_pode_turma(u, p.turma_id) then return json_build_object('ok', false, 'erro', 'Sem permissão.'); end if;
  select * into t from rrp_turmas where id = p.turma_id;
  perform rrp_lixeira_add(u, 'pesquisa', t.escola_id, t.id, null, format('Folha da pesquisa %s removida da turma %s', p.tipo, t.nome), to_jsonb(p));
  delete from rrp_pesquisas where id = p_id;
  return json_build_object('ok', true);
end $$;

-- ---------- concluir relato ----------
create or replace function rrp_relato_atualizar(p_token uuid, p_id uuid, p_status text, p_nota text default null) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token); r rrp_relatos; t rrp_turmas; a rrp_alunos;
begin
  select * into r from rrp_relatos where id = p_id;
  if r.id is null or not rrp_pode_turma(u, r.turma_id) then return json_build_object('ok', false, 'erro', 'Sem permissão.'); end if;
  if p_status not in ('lido','concluido') then return json_build_object('ok', false, 'erro', 'Situação inválida.'); end if;
  if p_status = 'concluido' and r.status <> 'concluido' then
    select * into t from rrp_turmas where id = r.turma_id;
    select * into a from rrp_alunos where id = r.aluno_id;
    perform rrp_lixeira_add(u, 'relato', t.escola_id, t.id, r.aluno_id,
      format('Relato%s da turma %s marcado como concluído', coalesce(' do aluno nº ' || lpad(a.numero::text, 2, '0'), ''), t.nome),
      jsonb_build_object('id', r.id, 'status', r.status, 'nota', r.nota, 'concluido_em', r.concluido_em, 'concluido_por', r.concluido_por));
  end if;
  update rrp_relatos set status = case when status = 'concluido' then status else p_status end,
    lido_em = coalesce(lido_em, now()),
    concluido_em = case when p_status = 'concluido' then now() else concluido_em end,
    concluido_por = case when p_status = 'concluido' then u.id else concluido_por end,
    nota = case when p_status = 'concluido' then left(nullif(trim(coalesce(p_nota,'')),''), 1000) else nota end
  where id = r.id;
  return json_build_object('ok', true);
end $$;

-- ---------- autorizar reinício ----------
create or replace function rrp_responder_reinicio(p_token uuid, p_aluno uuid, p_autorizar boolean) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token); a rrp_alunos; t rrp_turmas;
begin
  select * into a from rrp_alunos where id = p_aluno;
  if a.id is null or not rrp_pode_turma(u, a.turma_id) then return json_build_object('ok', false, 'erro', 'Sem permissão.'); end if;
  if a.reinicio_pedido_em is null then return json_build_object('ok', false, 'erro', 'Esse pedido não existe mais.'); end if;
  select * into t from rrp_turmas where id = a.turma_id;
  if p_autorizar then
    perform rrp_lixeira_add(u, 'reinicio', t.escola_id, t.id, a.id,
      format('Reinício do álbum autorizado para o aluno nº %s da turma %s', lpad(a.numero::text, 2, '0'), t.nome), null);
    update rrp_alunos set reinicio_autorizado_em = now(), reinicio_autorizado_por = u.id where id = a.id;
  else update rrp_alunos set reinicio_pedido_em = null, reinicio_autorizado_em = null, reinicio_autorizado_por = null where id = a.id; end if;
  return json_build_object('ok', true);
end $$;

-- ---------- listar ----------
create or replace function rrp_lixeira(p_token uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token);
begin
  delete from rrp_lixeira where expira_em < now();
  return coalesce((
    select json_agg(json_build_object('id', l.id, 'tipo', l.tipo, 'resumo', l.resumo, 'escola_id', l.escola_id, 'escola', e.nome, 'turma_id', l.turma_id,
             'feito_por', l.feito_por_nome, 'feito_em', l.feito_em, 'expira_em', l.expira_em, 'desfeito_em', l.desfeito_em, 'desfeito_por', l.desfeito_por_nome,
             'pode', l.desfeito_em is null and rrp_pode_desfazer(u, l)) order by l.feito_em desc)
      from rrp_lixeira l left join rrp_escolas e on e.id = l.escola_id
     where u.perfil in ('admin','secretaria')
        or (u.perfil = 'coordenador' and l.escola_id = u.escola_id)
        or (u.perfil = 'professor' and (l.feito_por = u.id or (l.turma_id is not null and rrp_ve_turma(u, l.turma_id))) and l.tipo <> 'usuario')), '[]'::json);
end $$;

create or replace function rrp_pode_desfazer(u rrp_usuarios, l rrp_lixeira) returns boolean
language sql security definer set search_path = public as $$
  select l.expira_em > now() and (
       u.perfil = 'admin'
    or (u.perfil = 'coordenador' and l.escola_id = u.escola_id and not (l.tipo = 'usuario' and coalesce(l.dados->'usuario'->>'perfil','') <> 'professor'))
    or (u.perfil = 'professor' and l.tipo in ('codigo','aparelho','pesquisa','relato','reinicio') and l.turma_id is not null and rrp_pode_turma(u, l.turma_id)));
$$;

-- ---------- desfazer ----------
create or replace function rrp_lixeira_desfazer(p_token uuid, p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u rrp_usuarios := rrp_sessao(p_token); l rrp_lixeira; d jsonb; a rrp_alunos; x rrp_usuarios;
begin
  select * into l from rrp_lixeira where id = p_id for update;
  if l.id is null then return json_build_object('ok', false, 'erro', 'Registro não encontrado (pode ter passado do prazo de 30 dias).'); end if;
  if l.desfeito_em is not null then return json_build_object('ok', false, 'erro', 'Esta ação já foi desfeita.'); end if;
  if not rrp_pode_desfazer(u, l) then return json_build_object('ok', false, 'erro', 'Sem permissão para desfazer esta ação.'); end if;
  d := l.dados;

  if l.tipo = 'turma' then
    if exists (select 1 from rrp_turmas where id = l.turma_id) then return json_build_object('ok', false, 'erro', 'A turma já existe.'); end if;
    if not exists (select 1 from rrp_escolas where id = l.escola_id) then return json_build_object('ok', false, 'erro', 'A escola desta turma não existe mais.'); end if;
    if exists (select 1 from rrp_alunos a2 join jsonb_array_elements(d->'alunos') e on a2.codigo = e->>'codigo') then
      return json_build_object('ok', false, 'erro', 'Algum código desta turma já está sendo usado por outro aluno.'); end if;
    begin
      insert into rrp_turmas select * from jsonb_populate_record(null::rrp_turmas, d->'turma');
    exception when unique_violation then
      return json_build_object('ok', false, 'erro', 'Já existe outra turma com o mesmo nome nesta escola e neste ano. Renomeie ou exclua a outra antes.');
    end;
    insert into rrp_alunos select * from jsonb_populate_recordset(null::rrp_alunos, rrp_sem_usuario_inexistente(d->'alunos', 'reinicio_autorizado_por'));
    insert into rrp_pesquisas select * from jsonb_populate_recordset(null::rrp_pesquisas, rrp_sem_usuario_inexistente(d->'pesquisas', 'lancado_por'));
    insert into rrp_respostas select * from jsonb_populate_recordset(null::rrp_respostas, d->'respostas');
    insert into rrp_relatos select * from jsonb_populate_recordset(null::rrp_relatos, rrp_sem_usuario_inexistente(d->'relatos', 'concluido_por'));
    insert into rrp_reinicios select * from jsonb_populate_recordset(null::rrp_reinicios, rrp_sem_usuario_inexistente(d->'reinicios', 'autorizado_por'));
    insert into rrp_professor_turmas select p.* from jsonb_populate_recordset(null::rrp_professor_turmas, d->'professores') p
      where exists (select 1 from rrp_usuarios x2 where x2.id = p.usuario_id);

  elsif l.tipo = 'usuario' then
    x := jsonb_populate_record(null::rrp_usuarios, d->'usuario');
    if x.escola_id is not null and not exists (select 1 from rrp_escolas where id = x.escola_id) then return json_build_object('ok', false, 'erro', 'A escola deste login não existe mais.'); end if;
    begin
      insert into rrp_usuarios select x.*;
    exception when unique_violation then
      return json_build_object('ok', false, 'erro', 'Já existe outro login com o mesmo nome de usuário.');
    end;
    insert into rrp_professor_turmas(usuario_id, turma_id)
      select x.id, (e #>> '{}')::uuid from jsonb_array_elements(coalesce(d->'turmas', '[]')) e
       where exists (select 1 from rrp_turmas t where t.id = (e #>> '{}')::uuid) on conflict do nothing;

  elsif l.tipo in ('codigo','aparelho') then
    select * into a from rrp_alunos where id = l.aluno_id;
    if a.id is null then return json_build_object('ok', false, 'erro', 'Este aluno não existe mais. Se a turma foi excluída, desfaça primeiro a exclusão da turma.'); end if;
    if exists (select 1 from rrp_alunos where codigo = d->>'codigo' and id <> a.id) then return json_build_object('ok', false, 'erro', 'O código antigo já está sendo usado por outro aluno.'); end if;
    update rrp_alunos set codigo = d->>'codigo', device_id = d->>'device_id', vinculado_em = (d->>'vinculado_em')::timestamptz,
      tentativa_outro_aparelho = (d->>'tentativa_outro_aparelho')::timestamptz where id = a.id;

  elsif l.tipo = 'pesquisa' then
    if not exists (select 1 from rrp_turmas where id = l.turma_id) then return json_build_object('ok', false, 'erro', 'A turma desta folha não existe mais. Desfaça primeiro a exclusão da turma.'); end if;
    insert into rrp_pesquisas select * from jsonb_populate_recordset(null::rrp_pesquisas, rrp_sem_usuario_inexistente(jsonb_build_array(d), 'lancado_por'))
      on conflict (id) do nothing;

  elsif l.tipo = 'relato' then
    if not exists (select 1 from rrp_relatos where id = (d->>'id')::uuid) then return json_build_object('ok', false, 'erro', 'Este relato não existe mais. Se a turma foi excluída, desfaça primeiro a exclusão da turma.'); end if;
    update rrp_relatos set status = d->>'status', nota = d->>'nota', concluido_em = (d->>'concluido_em')::timestamptz,
      concluido_por = case when exists (select 1 from rrp_usuarios where id = (d->>'concluido_por')::uuid) then (d->>'concluido_por')::uuid else null end
     where id = (d->>'id')::uuid;

  elsif l.tipo = 'reinicio' then
    select * into a from rrp_alunos where id = l.aluno_id;
    if a.id is null then return json_build_object('ok', false, 'erro', 'Este aluno não existe mais.'); end if;
    if a.reinicio_autorizado_em is null then return json_build_object('ok', false, 'erro', 'O celular do aluno já reiniciou o álbum. O progresso anterior está guardado no Histórico de reinícios (botão Cópia completa).'); end if;
    update rrp_alunos set reinicio_autorizado_em = null, reinicio_autorizado_por = null where id = a.id;
  end if;

  update rrp_lixeira set desfeito_em = now(), desfeito_por_nome = u.nome where id = l.id;
  return json_build_object('ok', true);
end $$;

revoke all on function rrp_lixeira_add(rrp_usuarios, text, uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;
revoke all on function rrp_sem_usuario_inexistente(jsonb, text) from public, anon, authenticated;
revoke all on function rrp_pode_desfazer(rrp_usuarios, rrp_lixeira) from public, anon, authenticated;
grant execute on function rrp_lixeira(uuid), rrp_lixeira_desfazer(uuid, uuid), rrp_excluir_turma(uuid, uuid), rrp_excluir_usuario(uuid, uuid),
  rrp_liberar_aparelho(uuid, uuid, boolean), rrp_excluir_pesquisa(uuid, uuid), rrp_relato_atualizar(uuid, uuid, text, text),
  rrp_responder_reinicio(uuid, uuid, boolean) to anon, authenticated;

-- ============================================================
-- Autorização do reinício no próprio celular do aluno (aplicado em 10/12/2026)
-- Só professor (da turma), coordenação (da escola) ou administrador. Fica registrado no histórico.
-- O texto completo está na migração rrp_autorizar_presencial do Supabase.
-- ============================================================
