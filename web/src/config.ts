// Where the app reads and signs. Onyx is the default; scripts set the local
// chain's values. Nothing here is secret.
const env = import.meta.env;

export interface Config {
  chainId: string;
  chainName: string;
  rpc: string;
  gnoweb: string;
  realm: string; // gno.land/r/<namespace>/bountyvault
  devSigner: boolean; // local chain only, see vite.config.ts
  demo: boolean; // read-only preview of a snapshot (`npm run build:demo`): nothing is signed
}

export const CONFIG: Config = {
  chainId: env.VITE_CHAIN_ID || 'onyx-1',
  chainName: env.VITE_CHAIN_NAME || 'Onyx testnet',
  rpc: env.VITE_RPC_URL || 'https://rpc.onyx.testnets.gno.land:443',
  gnoweb: env.VITE_GNOWEB_URL || 'https://onyx.testnets.gno.land',
  realm: env.VITE_REALM_PATH || 'gno.land/r/g1kkhdtmwq825czwwhw34f5ws3h69qhv42rfj2cx/bountyvault', // the Onyx deployment
  devSigner: false,
  demo: env.VITE_DEMO === '1',
};

/** The preview's stored answers, by the query that would have asked the node. */
export const snapshot: { answers: Record<string, unknown> } = { answers: {} };

/** The preview reads one file taken from a local test chain instead of a node. */
async function loadSnapshot(): Promise<{ name: string; address: string }[]> {
  try {
    const s = await (await fetch('snapshot.json')).json();
    // devSigner here only means "switch between the test accounts"; signing is refused in demo.
    Object.assign(CONFIG, { chainId: s.chainId, chainName: 'Local test chain', rpc: '', gnoweb: '', realm: s.pkg, devSigner: true });
    snapshot.answers = s.answers;
    return s.accounts;
  } catch {
    return [];
  }
}

/** In local development the dev server knows the realm path and the test accounts. */
export async function loadDevConfig(): Promise<{ name: string; address: string }[]> {
  if (CONFIG.demo) return loadSnapshot();
  if (!env.DEV) return [];
  try {
    const res = await fetch('/__dev/state');
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) return [];
    const s = await res.json();
    CONFIG.chainId = s.chainId;
    CONFIG.chainName = 'Local test chain';
    CONFIG.rpc = s.rpc;
    CONFIG.gnoweb = '';
    CONFIG.realm = s.pkg;
    CONFIG.devSigner = true;
    return s.accounts;
  } catch {
    return [];
  }
}

/** Gas asked for each call, above what the local chain measured (docs/api.md). */
export const GAS: Record<string, number> = {
  CreateBounty: 35_000_000,
  Apply: 25_000_000,
  AssignWorker: 28_000_000,
  SubmitWork: 25_000_000,
  ApproveWork: 25_000_000,
  CancelOpenBounty: 25_000_000,
  OpenDispute: 25_000_000,
  ResolveDispute: 28_000_000,
  FinalizeExpired: 25_000_000,
  FinalizeReview: 25_000_000,
  FinalizeDispute: 28_000_000,
};
/** Onyx gas price: 1 ugnot per 1000 gas. */
export const feeFor = (func: string) => Math.ceil((GAS[func] ?? 30_000_000) / 1000);
/** Largest storage deposit measured per call on the local chain, in ugnot. */
export const STORAGE: Record<string, number> = { CreateBounty: 1_100_000, Apply: 400_000, AssignWorker: 370_000 };
export const storageFor = (func: string) => STORAGE[func] ?? 160_000;
