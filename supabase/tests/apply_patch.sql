-- apply_patch: a save made from an old version is refused, so two people can't overwrite each other's gallons.
-- Run on a fresh local Postgres after stubs.sql and schema.sql.
\set ON_ERROR_STOP 1
insert into auth.users values ('00000000-0000-0000-0000-0000000000a1','owner@x.test'),('00000000-0000-0000-0000-0000000000a2','crew@x.test');
set request.uid = '00000000-0000-0000-0000-0000000000a1';
select public.create_org('Patch Cider') as org \gset
insert into org_members values (:'org','00000000-0000-0000-0000-0000000000a2','member');
set role authenticated;
select set_config('test.org', :'org', false) \gset
do $$
declare o uuid := current_setting('test.org'); v bigint; w bigint; g numeric;
begin
  v := public.apply_patch(o, '{"up":{"vessels":[{"id":"T-01","gal":1000}],"bins":[]},"max":{"wo":5}}');
  select version into w from app_state where org_id = o;
  assert v = w and v > 0, 'a save without a base is taken, as older copies of the app send it';
  assert (select data->'bins' = '[]' from app_state where org_id = o), 'an empty list the record lacks is created';
  perform public.apply_patch(o, '{"up":{"vessels":[]}}');
  assert (select jsonb_array_length(data->'vessels') = 1 from app_state where org_id = o), 'an empty up leaves a list that has records alone';
  select version into v from app_state where org_id = o;

  w := public.apply_patch(o, jsonb_build_object('base', v, 'id', 'sv1', 'up', '{"vessels":[{"id":"T-01","gal":700}]}'::jsonb));
  assert w = v + 1, 'a save from the current version is taken';
  assert exists (select 1 from app_state_changes where org_id = o and version = w and patch->>'id' = 'sv1'), 'its id is kept with the change';
  assert public.apply_patch(o, jsonb_build_object('base', v, 'id', 'sv1', 'up', '{"vessels":[{"id":"T-01","gal":700}]}'::jsonb)) = -1, 'the same save sent twice lands once';
  assert public.apply_patch(o, jsonb_build_object('base', v, 'id', 'sv2', 'up', '{"vessels":[{"id":"T-01","gal":600}]}'::jsonb)) = -1, 'a save from an old version is refused';
  select (data->'vessels'->0->>'gal')::numeric into g from app_state where org_id = o;
  assert g = 700 and (select version from app_state where org_id = o) = w, 'a refused save changes nothing';
  assert not exists (select 1 from app_state_changes where org_id = o and patch->>'id' = 'sv2'), 'and leaves no change behind';
  assert (select (data->'next'->>'wo')::int = 5 from app_state where org_id = o), 'counters kept';
end $$;
set request.uid = '00000000-0000-0000-0000-0000000000a2';
do $$ begin perform public.apply_patch(current_setting('test.org')::uuid, '{"up":{"users":[{"id":"u9"}]}}'); raise exception 'SHOULD HAVE FAILED';
  exception when others then if sqlerrm not like 'B2B_PEOPLE%' then raise; end if; end $$;
-- crew can't wipe what the facility makes, whichever way it is sent
do $$ declare o uuid := current_setting('test.org'); t text; begin
  foreach t in array array['{"up":{"facility":[]}}','{"del":{"facility":["x"]}}','{"set":[[["facility"],{}]]}','{"unset":[["facility"]]}'] loop
    begin perform public.apply_patch(o, t::jsonb); raise exception 'SHOULD HAVE FAILED %', t; exception when others then if sqlerrm not like 'B2B_PEOPLE%' then raise; end if; end;
  end loop;
  perform public.apply_patch(o, '{"up":{"next":[]}}');
  assert (select data->'next'->>'wo' = '5' from app_state where org_id = o), 'counters can''t be replaced by a list';
  begin perform public.save_state(o, '{}', (select version from app_state where org_id = o)); raise exception 'SHOULD HAVE FAILED'; exception when others then if sqlerrm not like 'B2B_OLD%' then raise; end if; end;
end $$;
reset role;
-- the hourly copy holds the record from before the change
update app_state_history set saved_at = now() - interval '2 hours' where org_id = :'org';
set role authenticated;
select public.apply_patch(:'org', '{"up":{"vessels":[{"id":"T-01","gal":1}]}}') > 0 as ok \gset
reset role;
do $$ begin assert (select (data->'vessels'->0->>'gal')::numeric = 700 from app_state_history where org_id = current_setting('test.org')::uuid order by saved_at desc limit 1), 'snapshot is from before the mistake'; end $$;
-- photos: only the person who took it, or someone who can change Setup, may delete one
insert into storage.objects (bucket_id, name, owner_id) values ('photos', :'org' || '/a.jpg', '00000000-0000-0000-0000-0000000000a1'), ('photos', :'org' || '/b.jpg', '00000000-0000-0000-0000-0000000000a2'), ('photos', :'org' || '/c.jpg', '00000000-0000-0000-0000-0000000000a2');
grant usage on schema storage to authenticated; grant all on storage.objects to authenticated;
set role authenticated;
delete from storage.objects;
reset role;
do $$ begin assert (select count(*) = 1 from storage.objects), 'crew deletes only their own photos'; end $$;
set request.uid = '00000000-0000-0000-0000-0000000000a1';
set role authenticated;
delete from storage.objects;
reset role;
do $$ begin assert (select count(*) = 0 from storage.objects), 'the owner can delete any'; end $$;
select 'apply_patch tests passed' as result;
