import type { SupabaseClient } from "@supabase/supabase-js";
import type { Query } from "./database";

const PRIMARY_KEYS: Record<string, string> = {
  games: "user_id, id",
  analyses: "user_id, game_id, preset",
  progress_items: "user_id, kind, id",
};

/**
 * Stands in for the Supabase library, covering only what the app uses. It sends
 * the same SQL that Supabase would to the test database, so the app's own code,
 * the merge rules and the privacy rules are all tested together.
 */
export const createTestClient = (query: Query) =>
  ({
    from: (table: string) => new TableRequest(query, table),
    rpc: (name: string) => ({
      throwOnError: () => query(`select ${name}()`),
    }),
  }) as unknown as SupabaseClient;

class TableRequest {
  private rows?: object[];
  private columns = "*";
  private filters: string[] = [];
  private params: unknown[] = [];
  private ending = "";

  constructor(
    private readonly query: Query,
    private readonly table: string
  ) {}

  upsert(rows: object[]) {
    this.rows = rows;
    return this;
  }

  select(columns = "*") {
    this.columns = columns;
    return this;
  }

  eq(column: string, value: unknown) {
    return this.where(`${column} = $`, value);
  }

  gte(column: string, value: unknown) {
    return this.where(`${column} >= $`, value);
  }

  in(column: string, values: unknown[]) {
    return this.where(`${column}::text = any($)`, values);
  }

  order(column: string) {
    this.ending += ` order by ${column}`;
    return this;
  }

  limit(count: number) {
    this.ending += ` limit ${count}`;
    return this;
  }

  async throwOnError() {
    const sql = this.rows ? this.upsertSql(this.rows) : this.selectSql();
    // As JSON, so that dates and bytes come back the way Supabase sends them.
    const rows = await this.query<{ row: object }>(
      `with result as (${sql}) select to_jsonb(result) as row from result`,
      this.params
    );
    return { data: rows.map(({ row }) => row) };
  }

  private where(condition: string, value: unknown) {
    this.params.push(value);
    this.filters.push(condition.replace("$", `$${this.params.length}`));
    return this;
  }

  private selectSql() {
    const where = this.filters.length
      ? ` where ${this.filters.join(" and ")}`
      : "";
    return `select ${this.columns} from ${this.table}${where}${this.ending}`;
  }

  private upsertSql(rows: object[]) {
    const columns = Object.keys(rows[0]);
    this.params = [JSON.stringify(rows)];
    return `
      insert into ${this.table} (${columns.join(", ")})
      select ${columns.join(", ")}
      from jsonb_populate_recordset(null::${this.table}, $1::jsonb)
      on conflict (${PRIMARY_KEYS[this.table]}) do update
      set ${columns.map((name) => `${name} = excluded.${name}`).join(", ")}
      returning ${this.columns}`;
  }
}
