// Supabase falso en memoria: el cliente de usuario solo ve sus filas (simula RLS); el admin lo ve todo.
export type SupabaseClient = any;
export const DB: Record<string, any[]> = { workouts: [], profiles: [], user_state: [], ai_usage: [], coach_conversations: [], coach_messages: [], coach_memory: [], ai_cache: [] };
export const USERS: Record<string, { id: string; email: string }> = { 'tok-A': { id: 'uA', email: 'a@x' }, 'tok-B': { id: 'uB', email: 'b@x' } };
let seq = 1;

class Q {
  filters: ((r: any) => boolean)[] = []; ord: [string, boolean] | null = null; lim = Infinity; op = 'select'; payload: any; one = 0; cols = '*'; returning = false;
  table: string; uid: string | null;
  constructor(table: string, uid: string | null) { this.table = table; this.uid = uid; }
  select(c = '*') { if (this.op === 'select') this.cols = c; else this.returning = true; return this; }
  eq(k: string, v: any) { this.filters.push(r => String(r[k]) === String(v)); return this; }
  in(k: string, vs: any[]) { this.filters.push(r => vs.map(String).includes(String(r[k]))); return this; }
  order(k: string, o: { ascending?: boolean } = {}) { this.ord = [k, o.ascending !== false]; return this; }
  limit(n: number) { this.lim = n; return this; }
  maybeSingle() { this.one = 1; return this; }
  single() { this.one = 2; return this; }
  insert(p: any) { this.op = 'insert'; this.payload = p; return this; }
  upsert(p: any) { this.op = 'upsert'; this.payload = p; return this; }
  update(p: any) { this.op = 'update'; this.payload = p; return this; }
  delete() { this.op = 'delete'; return this; }
  rows() { let rs = DB[this.table].filter(r => !this.uid || r.user_id === this.uid); this.filters.forEach(f => { rs = rs.filter(f); }); return rs; }
  exec() {
    if (this.op === 'insert' || this.op === 'upsert') {
      const list = (Array.isArray(this.payload) ? this.payload : [this.payload]).map((r: any) => ({ id: r.id ?? (this.table === 'coach_conversations' ? 'conv-' + seq++ : seq++), created_at: new Date(Date.now() + seq).toISOString(), ...r }));
      if (this.uid && list.some((r: any) => r.user_id !== this.uid)) return { data: null, error: { message: 'RLS' } };
      if (this.op === 'upsert' && this.table === 'ai_cache') list.forEach((r: any) => { DB.ai_cache = DB.ai_cache.filter(x => !(x.user_id === r.user_id && x.kind === r.kind && x.fingerprint === r.fingerprint)); });
      DB[this.table].push(...list);
      return { data: this.one === 2 ? list[0] : list, error: null };
    }
    if (this.op === 'update') { this.rows().forEach(r => Object.assign(r, this.payload)); return { data: null, error: null }; }
    if (this.op === 'delete') { const del = new Set(this.rows()); DB[this.table] = DB[this.table].filter(r => !del.has(r)); return { data: null, error: null }; }
    let rs = this.rows().slice();
    if (this.ord) { const [k, asc] = this.ord; rs.sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * (asc ? 1 : -1)); }
    rs = rs.slice(0, this.lim);
    if (this.one) return { data: rs[0] ?? null, error: null };
    return { data: rs, error: null };
  }
  then(res: any, rej: any) { try { res(this.exec()); } catch (e) { rej(e); } }
}

export function createClient(_url: string, key: string, opts: any = {}) {
  const auth = opts.global?.headers?.Authorization?.replace('Bearer ', '');
  const isAdmin = key === 'service';
  const uid = isAdmin ? null : (USERS[auth]?.id ?? 'nobody');
  return {
    auth: {
      getUser: async (jwt: string) => USERS[jwt] ? { data: { user: USERS[jwt] }, error: null } : { data: { user: null }, error: { message: 'bad' } },
      admin: { deleteUser: async (id: string) => { Object.keys(DB).forEach(t => { DB[t] = DB[t].filter(r => r.user_id !== id); }); return { error: null }; } },
    },
    from: (t: string) => new Q(t, uid),
    rpc: async (fn: string, args: any) => {
      if (!isAdmin) return { data: null, error: { message: 'denied' } };
      const day = new Date().toISOString().slice(0, 10);
      if (fn === 'ai_usage_today_total') return { data: DB.ai_usage.filter(r => r.day === day).reduce((a, r) => a + r.requests, 0), error: null };
      if (fn === 'ai_usage_add') {
        let r = DB.ai_usage.find(x => x.user_id === args.p_user && x.day === day);
        if (!r) DB.ai_usage.push(r = { user_id: args.p_user, day, requests: 0, tokens_in: 0, tokens_out: 0 });
        r.requests++; r.tokens_in += args.p_in; r.tokens_out += args.p_out; return { data: r.requests, error: null };
      }
      return { data: null, error: { message: 'unknown' } };
    },
  };
}
