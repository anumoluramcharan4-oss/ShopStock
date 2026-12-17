import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import { get, put, secure } from "./device";
import { seed } from "./seed";
import type { Data } from "./model";
import { uid } from "./domain";
export type Snapshot = { version: number; data: Data };
export const demo = process.env.EXPO_PUBLIC_MODE === "demo";
const url = process.env.EXPO_PUBLIC_SUPABASE_URL,
  key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
function configuredClient() {
  if (demo || !url?.startsWith("https://") || !key) return null;
  try {
    return createClient(url, key, {
      auth: {
        storage: secure,
        persistSession: true,
        detectSessionInUrl: false,
        autoRefreshToken: true,
      },
    });
  } catch {
    // A malformed environment must not crash startup or switch to sample data.
    return null;
  }
}
export const client = configuredClient();

// Keep SQL internals and supplier data out of client diagnostics.
function rpcFailure(code: string, status: number): never {
  if (code === "40001") throw Error("Conflict");
  if (
    code === "42501" ||
    status === 401 ||
    status === 403 ||
    code === "PGRST301" ||
    code === "PGRST303"
  )
    throw Error("Owner");
  if (code === "PGRST202" || code === "42883" || status === 404)
    throw Error("Configuration");
  if (code === "P0001" || code.startsWith("23") || code.startsWith("22"))
    throw Error("Invalid");
  throw Error("Network");
}
export async function read(): Promise<Snapshot> {
  if (demo) {
    const existing = get("demo1");
    if (existing) return JSON.parse(existing);
    const first = { version: 1, data: seed() };
    put("demo1", JSON.stringify(first));
    return first;
  }
  if (!client) throw Error("Configuration");
  const { data, error, status } = await client.rpc("read_shop");
  if (error) rpcFailure(error.code ?? "", status);
  if (!data?.data || !Number.isInteger(data.version))
    throw Error("Configuration");
  return data;
}
export async function commit(
  previous: Snapshot,
  data: Data,
  request = uid(),
): Promise<Snapshot> {
  if (demo) {
    const next = { data, version: previous.version + 1 };
    if (JSON.parse(get("demo1")!).version !== previous.version)
      throw Error("Conflict");
    put("demo1", JSON.stringify(next));
    return next;
  }
  if (!client) throw Error("Configuration");
  const {
    error,
    data: version,
    status,
  } = await client.rpc("commit_shop", {
    expected_version: previous.version,
    request_id: request,
    payload: data,
  });
  if (error) rpcFailure(error.code ?? "", status);
  if (version !== previous.version + 1) throw Error("Conflict");
  return { version, data };
}
