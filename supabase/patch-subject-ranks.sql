-- 좋아하는 과목 / 점수가 잘 나오는 과목 (순위 1~3).
-- 채점·해석에는 쓰지 않고 저장만 합니다. 기존 행은 비어 있어도 됩니다.
-- Supabase SQL Editor에서 한 번 실행하세요.

alter table public.sessions
  add column if not exists fav_subject_1 text,
  add column if not exists fav_subject_2 text,
  add column if not exists fav_subject_3 text,
  add column if not exists score_subject_1 text,
  add column if not exists score_subject_2 text,
  add column if not exists score_subject_3 text;

create or replace function public.submit_aop_session(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.access_codes%rowtype;
begin
  select * into c
  from public.access_codes
  where id = (p->>'access_code_id')::uuid and active
  limit 1;
  if not found then
    raise exception 'invalid code';
  end if;

  insert into public.sessions (
    id, access_code_id, result_no, display_name, gender, grade,
    school_performance,
    fav_subject_1, fav_subject_2, fav_subject_3,
    score_subject_1, score_subject_2, score_subject_3,
    major, region,
    region_province, school_level, school_year, high_school_type, univ_level, univ_year, grad_level, adult_role_type,
    edition,
    answers, scores, attention_ok, lie_ok, reliable, consent_version, created_at
  ) values (
    (p->>'id')::uuid,
    c.id,
    p->>'result_no',
    p->>'display_name',
    p->>'gender',
    p->>'grade',
    nullif(p->>'school_performance', ''),
    nullif(p->>'fav_subject_1', ''),
    nullif(p->>'fav_subject_2', ''),
    nullif(p->>'fav_subject_3', ''),
    nullif(p->>'score_subject_1', ''),
    nullif(p->>'score_subject_2', ''),
    nullif(p->>'score_subject_3', ''),
    p->>'major',
    p->>'region',
    nullif(p->>'region_province', ''),
    nullif(p->>'school_level', ''),
    nullif(p->>'school_year', ''),
    nullif(p->>'high_school_type', ''),
    nullif(p->>'univ_level', ''),
    nullif(p->>'univ_year', ''),
    nullif(p->>'grad_level', ''),
    nullif(p->>'adult_role_type', ''),
    coalesce(nullif(p->>'edition', ''), 'univ'),
    p->'answers',
    p->'scores',
    (p->>'attention_ok')::boolean,
    (p->>'lie_ok')::boolean,
    (p->>'reliable')::boolean,
    p->>'consent_version',
    (p->>'created_at')::timestamptz
  );
  return p;
end;
$$;

create or replace function public.get_session_by_result(p_no text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare s public.sessions%rowtype;
declare c public.access_codes%rowtype;
begin
  select * into s from public.sessions
  where upper(result_no) = upper(trim(p_no))
  limit 1;
  if not found then
    return null;
  end if;
  select * into c from public.access_codes where id = s.access_code_id;
  return jsonb_build_object(
    'id', s.id,
    'access_code_id', s.access_code_id,
    'access_code', c.code,
    'code_kind', c.kind,
    'result_no', s.result_no,
    'display_name', s.display_name,
    'gender', s.gender,
    'grade', s.grade,
    'school_performance', s.school_performance,
    'fav_subject_1', s.fav_subject_1,
    'fav_subject_2', s.fav_subject_2,
    'fav_subject_3', s.fav_subject_3,
    'score_subject_1', s.score_subject_1,
    'score_subject_2', s.score_subject_2,
    'score_subject_3', s.score_subject_3,
    'major', s.major,
    'region', s.region,
    'region_province', s.region_province,
    'school_level', s.school_level,
    'school_year', s.school_year,
    'high_school_type', s.high_school_type,
    'univ_level', s.univ_level,
    'univ_year', s.univ_year,
    'grad_level', s.grad_level,
    'adult_role_type', s.adult_role_type,
    'edition', s.edition,
    'answers', s.answers,
    'scores', s.scores,
    'attention_ok', s.attention_ok,
    'lie_ok', s.lie_ok,
    'reliable', s.reliable,
    'consent_version', s.consent_version,
    'created_at', s.created_at
  );
end;
$$;

grant execute on function public.submit_aop_session(jsonb) to anon, authenticated;
grant execute on function public.get_session_by_result(text) to anon, authenticated;
