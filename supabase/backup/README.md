# Backups

Every night, a small script copies all accounts and saved progress to a private
folder in the project's Google Drive. Copies older than 30 days are deleted.

- `backup.gs` and `appsscript.json` are the script. It runs in
  [Google Apps Script](https://script.google.com), not on GitHub or our site.
- `read_backup()` in `supabase/migrations` is the only thing it can use. It
  reads, and can't change anything.
- `restore.sql` puts a copy back.

The files hold players' email addresses. Never share the folder, and never put a
backup in the repository or a chat.

## Setting it up

1. Signed in to the Google account that will hold the copies, make an Apps
   Script project. Show the manifest in its settings, then paste in both files.
2. Fill in the two values at the top of `backup.gs`.
3. Run `setUp` once and allow access. It can only reach the files it makes. It
   makes its own key, which nobody needs to see, and logs the key's hash.
4. Give the database the hash, in the SQL editor:

   ```sql
   insert into private.backup_key (hash) values (decode('HASH', 'hex'))
   on conflict (only_one) do update set hash = excluded.hash;
   ```

5. Run `backUp` once and check that a file appears in the folder.

To stop backups, run `delete from private.backup_key;`.

If a night fails, Google emails the account. If the database is empty, the
script stops instead of replacing good copies.

## Restoring

1. In a new Supabase project, run the files in `supabase/migrations` first. In
   the old one, nothing is needed.
2. Download a copy and unpack it. Load its text into one row:

   ```sql
   create table private.restore (backup jsonb not null);
   ```

   ```bash
   psql "$DATABASE_URL" -c "\copy private.restore from 'backup.json' csv quote e'\x01' delimiter e'\x02'"
   ```

3. Run `restore.sql`. It adds what is missing and keeps anything newer.
4. Run `drop table private.restore;` and delete the downloaded file.

Players then log in with Google as before.

Use the newest good copy. An older one can bring back an account that its player
has deleted since. If that happens, delete it again.
