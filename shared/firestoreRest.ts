/** Turns the Firestore REST API's typed values ({ stringValue: "a" }) into plain ones. */

export type RestValue = {
  nullValue?: null;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  stringValue?: string;
  timestampValue?: string;
  arrayValue?: { values?: RestValue[] };
  mapValue?: { fields?: Record<string, RestValue> };
};

export function fromRestFields(fields: Record<string, RestValue> = {}): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, fromRestValue(v)]));
}

function fromRestValue(v: RestValue): unknown {
  if (v.mapValue) return fromRestFields(v.mapValue.fields);
  if (v.arrayValue) return (v.arrayValue.values ?? []).map(fromRestValue);
  if (v.integerValue !== undefined) return Number(v.integerValue);
  return v.stringValue ?? v.booleanValue ?? v.doubleValue ?? v.timestampValue ?? null;
}
