// Each request rechecks the list of keys and revisions for its own company.
// The cache is only a source for row bodies, never for authorization.
export function createVersionedRowReader({ full, versions, changed, maxScopes = 4, maxAgeMs = 120_000, now = Date.now }) {
  const cache = new Map();
  const valid = row => typeof row?.key === "string" && row.key !== "" && typeof row.updated_at === "string" && row.updated_at !== "";
  const remember = (scope, rows, expires) => {
    if (!rows.every(valid)) return;
    cache.delete(scope);
    cache.set(scope, { rows: new Map(rows.map(row => [row.key, row])), expires });
    while (cache.size > maxScopes) cache.delete(cache.keys().next().value);
  };
  const readFull = async scope => {
    const expires = now() + maxAgeMs;
    const result = await full(scope);
    if (!result.error) remember(scope, result.data || [], expires);
    return result;
  };
  return async scope => {
    const entry = cache.get(scope);
    if (!entry || entry.expires <= now()) return readFull(scope);
    const versionResult = await versions(scope);
    if (versionResult.error) return versionResult;
    const current = versionResult.data || [];
    if (!current.every(valid)) return readFull(scope);
    const keys = current.filter(row => entry.rows.get(row.key)?.updated_at !== row.updated_at).map(row => row.key);
    const bodies = new Map();
    if (keys.length) {
      for (let i = 0; i < keys.length; i += 50) {
        const result = await changed(scope, keys.slice(i, i + 50));
        if (result.error) return result;
        for (const row of result.data || []) bodies.set(row.key, row);
      }
    }
    const data = current.map(row => bodies.get(row.key) || entry.rows.get(row.key));
    // A deletion or a new revision between the two reads must not resurrect old data.
    if (data.some((row, i) => row?.updated_at !== current[i].updated_at)) return readFull(scope);
    remember(scope, data, entry.expires);
    return { data, error: null };
  };
}
