/**
 * An in-memory stand-in for `firebase/database`, for `vi.mock`. Tests check the
 * data that ends up stored instead of which SDK calls were made.
 */

type Node = Record<string, unknown>;

/** Through JSON, as over the network: no object is shared between two places. */
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

let root: Node = {};
let ids = 0;
let refusal: Error | undefined;
let held = false;
const listeners = new Set<() => void>();

export const database = {
  reset(data: Node = {}) {
    root = copy(data);
    ids = 0;
    refusal = undefined;
    held = false;
    listeners.clear();
  },
  read: (path: string): unknown =>
    path.split("/").reduce<unknown>((node, key) => (node as Node | undefined)?.[key], root),
  /** Refuses writes from now on, as the security rules would. */
  refuseWrites: () => (refusal = new Error("PERMISSION_DENIED")),
  /** Accepts writes but never confirms them, as when the connection is gone. */
  loseConnection: () => (held = true),
};

function put(path: string, value: unknown): void {
  const keys = path.split("/");
  const last = keys.pop() as string;
  let node = root;
  for (const key of keys) node = (node[key] ??= {}) as Node;
  if (value === null) delete node[last];
  else node[last] = copy(value);
}

function rejectUndefined(value: unknown): void {
  if (value === undefined) throw new Error("Firebase does not accept undefined");
  if (typeof value === "object" && value !== null) Object.values(value).forEach(rejectUndefined);
}

async function write(changes: [path: string, value: unknown][]): Promise<void> {
  changes.forEach(([, value]) => rejectUndefined(value));
  if (refusal) throw refusal;
  changes.forEach(([path, value]) => put(path, value));
  listeners.forEach((listener) => listener());
  if (held) await new Promise(() => {});
}

export const ref = (_db: unknown, path: string) => path;
export const push = () => ({ key: `id-${(ids += 1)}` });
export const set = (path: string, value: unknown) => write([[path, value]]);
export const update = (path: string, changes: Node) =>
  write(Object.entries(changes).map(([key, value]) => [`${path}/${key}`, value]));

export function onValue(path: string, callback: (snapshot: { val: () => unknown }) => void) {
  const listener = () => {
    const value = path === ".info/connected" ? true : database.read(path);
    callback({ val: () => (value === undefined ? null : copy(value)) });
  };
  listeners.add(listener);
  listener();
  return () => listeners.delete(listener);
}
