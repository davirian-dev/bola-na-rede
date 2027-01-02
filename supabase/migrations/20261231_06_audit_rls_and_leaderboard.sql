-- Auditoria 2026-12-31: RLS restrito em profiles, community_packs fechado,
-- submit_leaderboard compatível com multi-slots e entitlement avaliado no servidor.

drop policy if exists "Perfis públicos para leitura" on public.profiles;
drop policy if exists "Usuário lê apenas próprio perfil" on public.profiles;
create policy "Usuário lê apenas próprio perfil"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Usuários logados criam pacotes" on public.community_packs;

create or replace function public.get_my_entitlement()
returns table (plan text, pro_expires_at timestamptz)
language sql
security definer
set search_path = public
as $$
  select
    case
      when p.plan = 'pro' and (p.pro_expires_at is null or p.pro_expires_at > now())
        then 'pro'
      else 'free'
    end as plan,
    p.pro_expires_at
  from public.profiles p
  where p.id = auth.uid();
$$;

revoke all on function public.get_my_entitlement() from public;
grant execute on function public.get_my_entitlement() to authenticated;
