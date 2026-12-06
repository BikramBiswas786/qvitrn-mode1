// Resumable deploy of the fresh tester contract.
// The contract address and the deploy key exist only in the process until the chain confirms the deploy.
// So they are persisted (the tester file, 0600, with read-back) BEFORE anything is submitted, the deploy tx id is
// persisted as soon as the tx is submitted, and a re-run picks the address up, confirms it on the indexer and
// continues (lock / register) instead of deploying a second contract.
//
// The SDK-facing pieces are injected (`create`, `submit`, `confirm`, `adopt`, `seal`) so the control flow is
// tested with fakes; scripts/tester/mode1.mjs supplies the real ones.
export async function resumeOrDeploy({ state, save, create, submit, confirm, adopt, seal, log = () => {} }) {
  const confirmExisting = async () => {
    const ok = await confirm(state.contract, state.deployTx ?? null);
    if (ok) return true;
    if (!state.deployTx) return false; // never submitted: nothing is on chain
    throw new Error(
      `The deploy tx ${state.deployTx} for ${state.contract.slice(0, 8)}… was submitted but the indexer does not show the contract yet. ` +
        "Re-run in a few minutes. To abandon it, remove `contract`, `deployKey` and `deployTx` from the tester file (its sealed deploy key stays in the custody folder).",
    );
  };

  if (state.contract) {
    if (await confirmExisting()) {
      await adopt(state.contract, state.deployKey ?? null);
      log(`picked up ${state.contract.slice(0, 8)}… from the tester file; confirmed on the indexer`);
      return { address: state.contract, tx: state.deployTx ?? null, resumed: true };
    }
    // Persisted before submit, but the submit never happened: forget it and deploy again.
    log(`${state.contract.slice(0, 8)}… was never submitted; deploying a new contract`);
    delete state.contract;
    delete state.deployKey;
    delete state.deployTx;
    save(state);
  }

  const created = await create();
  state.contract = created.address;
  state.deployKey = created.signingKey;
  delete state.deployTx;
  save(state); // store-first: address + deploy key are on disk before the tx leaves this process
  if (seal) await seal(created.address, created.signingKey); // sealed copy too; refuses the deploy if it fails
  const tx = await submit(created);
  state.deployTx = tx;
  save(state); // as soon as the deploy tx is submitted, before waiting for confirmation
  if (!(await confirm(created.address, tx))) {
    throw new Error(`The deploy tx ${tx} was submitted but is not confirmed on the indexer yet. Re-run to pick it up.`);
  }
  await adopt(created.address, created.signingKey);
  return { address: created.address, tx, resumed: false };
}
