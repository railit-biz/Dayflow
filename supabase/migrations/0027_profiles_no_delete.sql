-- 0027_profiles_no_delete.sql
-- 로그인한 사용자가 자기 profiles 행을 지우지 못하게 한다.
--
-- 행을 지우고 다시 만들면 0013 트리거가 plan_updated_at 을 비운다. 그러면 늦게 도착한 옛 플랜 변경을
-- 막는 시각 비교가 풀려, 끝난 구독의 Pro 가 다시 켜질 수 있다.
-- 앱은 이 행을 직접 지우지 않는다. 탈퇴는 auth.users 를 지우고, profiles 는 on delete cascade 로 함께 지워진다.

drop policy if exists profiles_delete_own on public.profiles;
revoke delete, truncate on public.profiles from anon, authenticated;
