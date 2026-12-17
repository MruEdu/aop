-- 공개 입장 코드를 AOP2027로 추가합니다.
-- Supabase SQL Editor에서 한 번 실행하세요.
insert into public.access_codes (id, code, kind, label, active)
values (
  '00000000-0000-0000-0000-000000000027',
  'AOP2027',
  'public',
  '공개 응시 2027',
  true
)
on conflict (code) do update
set active = true,
    kind = 'public',
    label = excluded.label;
