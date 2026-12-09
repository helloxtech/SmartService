-- Private clinic contact messages. Clinic administrators can review this private
-- schema table in Supabase Table Editor. The public API has no read route.
create table shifa_private.contact_submissions (
    id uuid primary key default gen_random_uuid(),
    name text not null check (char_length(name) between 1 and 120),
    email text not null check (char_length(email) between 3 and 254),
    message text not null check (char_length(message) between 1 and 2000),
    created_at timestamptz not null default clock_timestamp()
);
create index contact_submissions_created_at_idx on shifa_private.contact_submissions(created_at desc);
alter table shifa_private.contact_submissions enable row level security;
revoke all on shifa_private.contact_submissions from public, anon, authenticated;
grant insert on shifa_private.contact_submissions to service_role;

-- Separate service-only command so the established report-sharing RPC stays
-- unchanged and can be independently rolled back.
create function public.shifa_submit_contact(payload jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
    instant timestamptz := clock_timestamp();
    counter integer;
begin
    insert into shifa_private.rate_limits(key,count,reset_at)
    values('contact:' || (payload->>'clientHash'),1,instant + interval '15 minutes')
    on conflict(key) do update set
        count = case when shifa_private.rate_limits.reset_at <= instant then 1 else shifa_private.rate_limits.count + 1 end,
        reset_at = case when shifa_private.rate_limits.reset_at <= instant then instant + interval '15 minutes' else shifa_private.rate_limits.reset_at end
    returning count into counter;
    if counter > 5 then return jsonb_build_object('status','limited'); end if;

    insert into shifa_private.contact_submissions(name,email,message)
    values(payload->>'name',payload->>'email',payload->>'message');
    return jsonb_build_object('status','received');
end;
$$;
revoke all on function public.shifa_submit_contact(jsonb) from public, anon, authenticated;
grant execute on function public.shifa_submit_contact(jsonb) to service_role;
