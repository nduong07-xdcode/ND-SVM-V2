-- Điền issuer và client_id từ cấu hình OAuth của DA1 trước khi chạy trong SQL Editor của DA1.
begin;
create table if not exists public.account_prediction_history (
    id uuid primary key default gen_random_uuid(),
    owner_id uuid not null default auth.uid(),
    created_at timestamptz not null default now(),
    prediction_type text not null check (prediction_type in ('manual', 'file')),
    prediction_result text,
    sepal_length numeric, sepal_width numeric, petal_length numeric, petal_width numeric,
    file_name text, confidence numeric, execution_time_ms numeric, batch_results jsonb
);
create index if not exists account_history_by_owner on public.account_prediction_history(owner_id, created_at desc);
alter table public.account_prediction_history enable row level security;
revoke all on public.account_prediction_history from public, anon, authenticated;
grant select, insert, delete on public.account_prediction_history to authenticated;
do $$
declare
    issuer text := 'YOUR_CENTRAL_AUTH_ISSUER';
    client text := 'YOUR_DA1_CLIENT_ID';
begin
    if issuer not like 'https://%/auth/v1' or client = 'YOUR_DA1_CLIENT_ID' then
        raise exception 'Điền CENTRAL_AUTH_ISSUER và DA1_CLIENT_ID trước khi chạy.';
    end if;
    drop policy if exists account_history_owner on public.account_prediction_history;
    execute format(
        'create policy account_history_owner on public.account_prediction_history
         for all to authenticated using
           (owner_id = (select auth.uid()) and (select auth.jwt()->>''iss'') = %L
            and (select auth.jwt()->>''client_id'') = %L)', issuer, client);
    if to_regclass('public.iris_dataset') is not null then
        grant select on public.iris_dataset to authenticated;
        alter table public.iris_dataset enable row level security;
        drop policy if exists central_iris_reader on public.iris_dataset;
        execute format(
            'create policy central_iris_reader on public.iris_dataset for select to authenticated
             using ((select auth.jwt()->>''iss'') = %L and (select auth.jwt()->>''client_id'') = %L)', issuer, client);
    end if;
end $$;
commit;
