// Resumable deploy of the fresh tester contract.
// The contract address and the deploy key exist only in the process until the chain confirms the deploy.
// So they are persisted (five.json, 0600, with read-back) BEFORE anything is submitted, the deploy tx id is
// persisted as soon as the tx is submitted, and a re-run picks the address up, confirms it on the indexer and
// continues (lock / register) instead of deploying a second contract.
//
// The SDK-facing pieces are injected (`create`, `submit`, `confirm`, `adopt`, `seal`) so the control flow is
// tested with fakes; scripts/tester/mode1.mjs supplies the real ones.
export async function resumeOrDeploy({ five, save, create, submit, confirm, adopt, seal, log = () => {} }) {
  const confirmExisting = async () => {
    const ok = await confirm(five.contract, five.deployTx ?? null);
    if (ok) return true;
    if (!five.deployTx) return false; // never submitted: nothing is on chain
    throw new Error(
      `The deploy tx ${five.deployTx} for ${five.contract.slice(0, 8)}… was submitted but the indexer does not show the contract yet. ` +
        "Re-run in a few minutes. To abandon it, remove `contract`, `deployKey` and `deployTx` from the five-wallet file (its sealed deploy key stays in the custody folder).",
    );
  };

  if (five.contract) {
    if (await confirmExisting()) {
      await adopt(five.contract, five.deployKey ?? null);
      log(`picked up ${five.contract.slice(0, 8)}… from the five-wallet file; confirmed on the indexer`);
      return { address: five.contract, tx: five.deployTx ?? null, resumed: true };
    }
    // Persisted before submit, but the submit never happened: forget it and deploy again.
    log(`${five.contract.slice(0, 8)}… was never submitted; deploying a new contract`);
    delete five.contract;
    delete five.deployKey;
    delete five.deployTx;
    save(five);
  }

  const created = await create();
  five.contract = created.address;
  five.deployKey = created.signingKey;
  delete five.deployTx;
  save(five); // store-first: address + deploy key are on disk before the tx leaves this process
  if (seal) await seal(created.address, created.signingKey); // sealed copy too; refuses the deploy if it fails
  const tx = await submit(created);
  five.deployTx = tx;
  save(five); // as soon as the deploy tx is submitted, before waiting for confirmation
  if (!(await confirm(created.address, tx))) {
    throw new Error(`The deploy tx ${tx} was submitted but is not confirmed on the indexer yet. Re-run to pick it up.`);
  }
  await adopt(created.address, created.signingKey);
  return { address: created.address, tx, resumed: false };
}
