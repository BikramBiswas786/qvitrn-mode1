import * as runtime from "@midnight-ntwrk/compact-runtime";

export function pad(text) {
  const out = new Uint8Array(32);
  const raw = new TextEncoder().encode(text);
  if (raw.length > 32) throw new Error("pad overflow");
  out.set(raw);
  return out;
}

export function witness(secret) {
  return (context) => [context.privateState, secret];
}

export function cellWitness(cell, field) {
  return (context) => [context.privateState, cell[field]];
}

export async function start(Contract, witnesses, constructorArgs) {
  const contract = new Contract(witnesses);
  const init = await contract.initialState(runtime.createConstructorContext({}), ...constructorArgs);
  const address = runtime.sampleContractAddress();
  let ctx = runtime.createCircuitContext({
    circuitId: "selfOf",
    contractAddress: address,
    coinPublicKeyOrZswapState: address,
    contractState: init.currentContractState,
    privateState: init.currentPrivateState ?? {},
  });
  const self = await contract.circuits.selfOf(ctx);
  return { contract, address, self: self.result, ctx: self.context };
}

export function view(ledger, ctx) {
  const tables = ctx.queryContexts;
  const addr = tables ? Object.keys(tables)[0] : undefined;
  if (!addr) throw new Error("no query context");
  return ledger(tables[addr].state);
}
