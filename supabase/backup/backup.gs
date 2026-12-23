/**
 * Copies the database to Google Drive every night. It runs in Google Apps
 * Script, in the project's own Google account. See README.md in this folder.
 */

// Both are public: the app sends them to every visitor.
const SUPABASE_URL = "https://YOUR-PROJECT.supabase.co";
const PUBLISHABLE_KEY = "YOUR-PUBLISHABLE-KEY";

const FOLDER = "Chess Review backups";
const SOURCES = ["players", "games", "analyses", "progress_items"];
/** The privacy policy promises this number, so change both together. */
const DAYS_TO_KEEP = 30;

const settings = PropertiesService.getScriptProperties();

/** Run once by hand. Logs the hash that the database needs. */
function setUp() {
  if (!settings.getProperty("key")) {
    settings.setProperty("key", Utilities.getUuid() + Utilities.getUuid());
  }
  if (!settings.getProperty("folder")) {
    const folder = Drive.Files.create({
      name: FOLDER,
      mimeType: "application/vnd.google-apps.folder",
    });
    settings.setProperty("folder", folder.id);
  }
  ScriptApp.getProjectTriggers().forEach((trigger) =>
    ScriptApp.deleteTrigger(trigger)
  );
  ScriptApp.newTrigger("backUp").timeBased().everyDays(1).atHour(3).create();

  const hash = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    settings.getProperty("key"),
    Utilities.Charset.UTF_8
  )
    .map((byte) => (byte & 255).toString(16).padStart(2, "0"))
    .join("");
  console.log(`Hash of the backup key: ${hash}`);
}

/** Runs every night. If it fails, Google emails the account's owner. */
function backUp() {
  const now = new Date();
  const backup = { made_at: now.toISOString() };
  SOURCES.forEach((source) => {
    backup[source] = readAll(source);
  });
  // An emptied database must not push the good copies out.
  if (!backup.players.length) throw new Error("The database has no players.");

  const day = Utilities.formatDate(now, "Asia/Kolkata", "yyyy-MM-dd HHmm");
  const name = `chess-review ${day}.json.gz`;
  const file = Utilities.gzip(
    Utilities.newBlob(JSON.stringify(backup), "application/json"),
    name
  );
  Drive.Files.create({ name, parents: [settings.getProperty("folder")] }, file);
  deleteOld(now);
  console.log(
    `Saved ${name}: ` +
      SOURCES.map((source) => `${backup[source].length} ${source}`).join(", ")
  );
}

function readAll(source) {
  const rows = [];
  let after = null;
  do {
    const page = readPage(source, after);
    page.rows.forEach((row) => rows.push(row));
    after = page.next;
  } while (after);
  return rows;
}

function readPage(source, after) {
  const response = UrlFetchApp.fetch(
    `${SUPABASE_URL}/rest/v1/rpc/read_backup`,
    {
      method: "post",
      contentType: "application/json",
      headers: { apikey: PUBLISHABLE_KEY },
      payload: JSON.stringify({
        key: settings.getProperty("key"),
        source,
        after,
      }),
      muteHttpExceptions: true,
    }
  );
  // Without the address or the key, because this text is emailed and logged.
  if (response.getResponseCode() !== 200) {
    throw new Error(`Reading ${source} failed: ${response.getResponseCode()}`);
  }
  return JSON.parse(response.getContentText());
}

/** Deletes for good: the bin would keep them another 30 days. */
function deleteOld(now) {
  const limit = new Date(now.getTime() - DAYS_TO_KEEP * 24 * 60 * 60 * 1000);
  const old = Drive.Files.list({
    q:
      `'${settings.getProperty("folder")}' in parents` +
      ` and createdTime < '${limit.toISOString()}'`,
    pageSize: 100,
    fields: "files(id)",
  });
  old.files.forEach(({ id }) => Drive.Files.remove(id));
}
