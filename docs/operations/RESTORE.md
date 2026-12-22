# Put a company's records back to an earlier point

For a mistake too big to fix in the app. Work on one company's Supabase project at a time, and check
`instance_settings.name` or `orgs.name` first.

Before a change is saved, the record as it was is copied to `app_state_history` if the last copy is over an hour
old. Copies are kept hourly for 2 days, then daily for 30 days. Every single change is in `app_state_changes` for at
least 14 days, so the exact moment of a mistake can be found there.

1. Ask everyone to stop entering things, and have one person download a backup from **Setup → Account and backups**.
2. Find the change and the copy before it:

   ```sql
   select version, saved_at, saved_by, jsonb_object_keys(patch->'up') from app_state_changes order by version desc limit 50;
   select id, version, saved_at from app_state_history order by saved_at desc limit 20;
   ```

3. Put the copy back. **The version has to go up by one**, or phones that are open won't notice and will save their
   newer records over it. The first line keeps what is there now, in case this was the wrong copy.

   ```sql
   begin;
   insert into app_state_history (org_id, version, data) select org_id, version, data from app_state where org_id = '<org>';
   update app_state set data = (select data from app_state_history where id = <copy id>), version = version + 1, updated_at = now()
    where org_id = '<org>';
   commit;
   ```

4. Have everyone reload the app. Within a minute open phones pick it up by themselves, but a phone that was offline
   with unsent changes will still add those.
5. Enter again anything recorded after the copy was taken. `app_state_changes` lists it.
