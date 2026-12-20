# Q-VITRN Guide Book

**The post-quantum hybrid token and asset standard on Midnight: from a new wallet to building your own asset**

By Bikram Biswas · Edition of December 2026 · Reference implementation: [BikramBiswas786/qvitrn-mode1](https://github.com/BikramBiswas786/qvitrn-mode1) (`main`) · Proposal: [MIP #462](https://github.com/midnightntwrk/midnight-improvement-proposals/pull/462)

---

## Which path are you?

| You are… | You want to… | Start here | Time |
|---|---|---|---|
| **Someone with a browser and no coding background** | Understand what Q-VITRN is, see it live, check a transaction yourself, and learn what a wallet does | [Part I: The browser path](#part-i-the-browser-path) | 10 minutes (reading and verifying, no install) |
| **A Midnight user or developer** | Reproduce every published result, run your own wallet-to-transfer, then build your own token or asset on a Q-VITRN profile | [Part II: The Midnight path](#part-ii-the-midnight-path) | 2 minutes to verify, about an hour to a transfer of your own |
| **A developer from another chain** (EVM, Hedera, Starknet or elsewhere) who has never used Midnight or Compact | Install everything from scratch, recompute `keyOf`, the intent and the evidence from your own stack, and bring the shield pattern to your ecosystem | [Part III: The cross-chain path](#part-iii-the-cross-chain-path) | 15 minutes to reproduce the vectors |

Browser readers need only the plain-language part of [Section 1](#1-q-vitrn-in-plain-words). [Section 2](#2-why-it-matters-the-benefits) and [Section 3](#3-how-it-works) are optional for them. Developers should read Sections 1 to 3 before the rest: they take five minutes and give you the vocabulary for the rest of the book. The [Roadmap](#roadmap) and the [Reference](#reference) close the book.

---

## Contents

1. [Q-VITRN in plain words](#1-q-vitrn-in-plain-words)
2. [Why it matters: the benefits](#2-why-it-matters-the-benefits)
3. [How it works](#3-how-it-works)
4. [Part I: The browser path](#part-i-the-browser-path)
5. [Part II: The Midnight path](#part-ii-the-midnight-path)
6. [Part III: The cross-chain path](#part-iii-the-cross-chain-path)
7. [Troubleshooting](#troubleshooting)
8. [Roadmap](#roadmap)
9. [Reference](#reference)

---

## 1. Q-VITRN in plain words

Q-VITRN is a **post-quantum hybrid** standard for tokens and digital assets on Midnight.

**Plain-language picture.** Think of a safe that needs your signature and a one-time code. The code changes every time you open the safe. A future quantum computer might learn to fake signatures, but it cannot guess the code. Your assets stay locked to you, as long as your one-time code stays secret.

Every time an asset moves, its owner proves two things at the same moment:

1. **"I hold the account's normal digital signature key."** This is an Ed25519 signature, the kind of signature used across the industry today.
2. **"I know the account's one-time secret code."** This is a 32-byte secret whose Keccak-256 hash is stored on chain. The secret itself is never written anywhere public.

The one-time secret code is checked every time an asset moves. In the reference designs (Mode 1, Mode 2 and Grade 2), the Ed25519 signature is checked at the same moment, and both must pass, or nothing moves. As part of the same move, the owner locks in a brand-new secret for next time. **Each secret opens the account exactly once.**

**Why two checks?** A large enough quantum computer could, in principle, work out a signature key from its public key. That is what Shor's algorithm does to elliptic-curve signatures. It does not reverse a hash function. So even an attacker who could forge the signature still faces a hash lock that only the real owner can open, and that lock changes after every move.

> **Technical note.** Each spend is proven with Midnight's Compact zero-knowledge proof, which is an elliptic-curve zk-SNARK, and the signature is classical Ed25519. The part that resists Shor's algorithm comes from the rotating Keccak-256 hash lock that the circuit enforces on every spend. The reference profiles (Mode 1, Mode 2 and Grade 2) verify the Ed25519 signature inside the same circuit as the hash lock. Section 2 and Part II, step II.5, list which profiles do this.

---

## 2. Why it matters: the benefits

### For people who hold assets

- **Protection that looks ahead.** The hash lock guards every account against an attacker who has broken the signature scheme.
- **Every move is a fresh lock.** Secrets rotate on each spend, so an old secret is useless to anyone who finds it later.
- **Nothing to take on trust.** Every published transaction has a public receipt that anyone can look up in a browser.

### For builders

- **One envelope, many assets.** Fungible tokens, NFTs, NFT transfer authorization, semi-fungible lots with Expressed Terms records (SFT/ET), and governance all share the same hash-lock envelope: a one-time secret that rotates on every move. The hash is Keccak-256 in every profile except Mode 2, which uses SHA-256. Mode 1, Mode 2, Grade 2, hybrid-4s, hybrid-5, hybrid-6, hybrid-7, hybrid-7b and NFT-auth-1 also verify the Ed25519 signature inside the circuit, and so does hybrid-4, whose deploy is refused by design. Part II, step II.5, lists the hash and the signature check for each profile. Profiles share the same shape, so wallets and tools work across them.
- **The full intent is signed.** All the fields of a move are bound into one digest: chain, contract, account, asset, token, previous state, recipient, data, operation, amount, nonce and next key. A signed spend can't be replayed on another contract, sent to a different recipient or reused later.
- **Ready-made, tested building blocks.** There are Compact contracts that compile with Compact 0.37.0, a 137-test suite (plus 57 strict circuit tests), a JavaScript integration library (`qvitrn-core`) with its own conformance suite, and a custody library that stores and seals each next secret before any proof is built.
- **A clean upgrade path.** A new behavior gets a new profile id and a new contract. Deployed code is never silently edited, so integrations never break underneath you.
- **Safety gates built in.** The tooling runs only on the intended network, uses only a local proof server, and checks a contract's maintenance lock before it issues anything.

### For ecosystems

- **Portable by design.** `keyOf` and the intent digest are plain Keccak-256 over 32-byte words in Mode 1 and the other Keccak profiles. Mode 2 uses the same layout with SHA-256 (Part II, step II.5). Any chain with those hash functions, including every EVM chain natively, can recompute them byte for byte (Part III).
- **Additive.** The shield sits on top of what a chain already does. It adds a hash lock next to the existing signature and doesn't replace anything.
- **Independently checkable.** There are published vectors, two independent checkers (JavaScript and Python), a read-only reader for the live contracts, and an evidence checker that re-verifies 111 on-chain records against the public indexer.

---

## 3. How it works

### 3.1 The shield envelope

Each account on a Q-VITRN contract stores one **commitment**:

```
keyOf = Keccak-256( domain ‖ contract ‖ account ‖ secret )      each field is 32 bytes
```

- **domain** is a profile-specific label, for example `qvitrn-hybrid-key3` for Mode 1, encoded as UTF-8 and right-padded with zero bytes to 32 bytes.
- **contract** is the 32-byte contract address, so a commitment from one contract never opens another.
- **account** is the 32-byte account id. In Mode 1 it is a name such as `account-a`, padded the same way.
- **secret** is 32 random bytes that only the holder knows.

A spend (Mode 1 circuit `spend` in `contracts/qvitrn-hybrid-3.compact`) does all of this in one Compact transition:

1. It proves knowledge of `secret` such that `keyOf(...)` equals the stored commitment. The secret stays a private witness.
2. It verifies an **Ed25519 signature** over the **intent digest**.
3. It writes the **next commitment** `nextKey = keyOf(..., nextSecret)`. An empty next key, or one equal to the current commitment, is refused.
4. It applies the asset change (issue, transfer and so on), checking for overflow.

The asset moves and the key rotates, or nothing happens.

### 3.2 The intent digest

The Mode 1 intent is Keccak-256 over thirteen 32-byte words, starting with the profile tag:

| # | Word | Example (published vector, issue of 25) |
|---|---|---|
| 1 | profile tag | `pad("qvitrn-hybrid-3")` |
| 2 | chain | `pad("midnight-preview")` |
| 3 | contract | `0x11…11` |
| 4 | account | `pad("account-a")` |
| 5 | asset | `pad("qvitrn")` |
| 6 | token | `pad("fungible")` |
| 7 | previous state | `pad("state-0")` |
| 8 | recipient | 32 zero bytes (an issue has no recipient) |
| 9 | data | 32 zero bytes |
| 10 | op | `pad("issue")` |
| 11 | amount | `wordOf(25)` = Keccak-256 of the amount as 8 bytes, little-endian |
| 12 | nonce | `pad("nonce-0")` |
| 13 | next key | the next commitment (`0x22…22` in the vector) |

Published results that anyone can reproduce:

| Value | Hex |
|---|---|
| `keyOf(0x11…11, "account-a", 0x07…07)` | `c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1` |
| `wordOf(25)` | `545bd83f11ea144bbad616cbd6b3b7bdc1bce29111f4d03e2c9b894750ed57ea` |
| intent, issue 25 | `9f89be7b2ded2fa22c6a7d2891141a77315828f4b1d10e30c72fe40df445b72a` |

### 3.3 One spend, step by step

```mermaid
sequenceDiagram
    autonumber
    participant H as Holder (desktop)
    participant C as Custody store
    participant P as Local proof server (127.0.0.1:6300)
    participant M as Midnight contract
    H->>C: generate nextSecret, store with read-back, seal backup (AES-256-GCM)
    C-->>H: stored and sealed: proof may start
    H->>H: build intent (13 words) and sign it with Ed25519
    H->>P: witnesses: current secret, next secret, signature
    P-->>H: zero-knowledge proof
    H->>M: submit transaction (fee paid in Dust)
    M->>M: verify the zero-knowledge proof
    Note over M: inside the circuit: keyOf(secret) matches<br/>the stored commitment, and (in profiles<br/>that check Ed25519) the signature holds
    M->>M: store nextKey, apply asset change
    H->>M: read indexer: does the account now show keyOf(nextSecret)?
    M-->>H: yes: the pending secret becomes current
```

The network verifies the zero-knowledge proof. The Keccak preimage check and the Ed25519 signature check (for the profiles that verify Ed25519 in the circuit) happen inside that circuit, and the circuit's checks are enforced when the proof is verified.

The custody rule is **store first**. The next secret is written and sealed before any proof starts, so a crash never leaves an account without its next secret.

### 3.4 The profile family

A **profile** is one contract design with its own domain strings, its own evidence set and its own claim. New behavior means a new profile, which keeps every deployed contract stable for the integrations that rely on it.

```mermaid
flowchart TD
    R["The Q-VITRN rule<br/>Keccak-256 preimage + Ed25519<br/>one circuit, rotating secret"]
    R --> M1["Mode 1 · qvitrn-hybrid-3<br/>reference, live on Preview"]
    R --> M2["Mode 2 · qvitrn-rev-3<br/>separate authorization domain"]
    R --> G2["Grade 2 · qvitrn-grade2<br/>supply cap, two officers, locked"]
    R --> H["hybrid-4s / hybrid-6<br/>account derived from secret"]
    R --> T1["token-1<br/>versioned fungible with migration"]
    R --> AS["Asset models<br/>fungible-1 · nft-1 · nft-auth-1 · sft-et-1"]
    R --> GV["governance-1<br/>two-officer upgrade and lock"]
```

### 3.5 Evidence

Every published Preview transaction is listed in `evidence/runs.json` by its transaction identifier and rendered for people in `EVIDENCE.md`. The identifier (`tx` in `runs.json`) is 33 bytes. It is a different value from the transaction's indexer hash, which is what `EVIDENCE.md` shows and what an explorer searches for (Part III, section III.3). `npm run check-evidence` looks up every identifier on the public Midnight Preview indexer and prints its block, hash and circuit name. It then checks that no action on a listed contract is missing from the file. Today it prints:

```
found 111, missing 0, other-contract 0, unlisted 0
negative.json ok
rehearsal.json ok
```

The evidence is the public indexer itself. You don't need access to anything private to check it.

---

## Part I: The browser path

For anyone with a web browser. You will see the live standard, check a real transaction yourself and learn what a wallet does, all by reading and verifying, with nothing to install.

### Before you start: five words

| Word | In plain words |
|---|---|
| **Hash** | A short fingerprint of some data. The same data always gives the same fingerprint, and you can't work backwards from the fingerprint to the data. Q-VITRN's one-time secret is protected by a hash | 
| **Block** | A numbered batch of transactions recorded on the blockchain. Each block has a number, such as 395563 | 
| **Explorer** | A public website where you look up any transaction or block by pasting its identifier. It's like tracking a parcel by its number | 
| **Wallet** | Software that holds a public address (which you can share) and a private seed (which stays on your computer) | 
| **Test coins** | Free coins on Midnight Preview, called tNIGHT, used to try things out | 

### I.1 Open the desk (2 minutes)

Open either address. Both hosted addresses serve the same desk page, which shows the three reference contracts (Mode 1, Mode 2 and Grade 2). The repo desk, started with `npm run desk` from the repository, also lists the newer profiles (hybrid-4s, hybrid-5 and hybrid-6):

- <https://qvitrn-mode1-desk.netlify.app>
- <https://qvitrn-standard.netlify.app>

The desk has five tabs:

| Tab | What you see | Why it matters |
|---|---|---|
| **Sample** | The live Grade 2 asset: issued 1, cap 100, left 99, and four holders, checked against the contract's live state fingerprint | It shows a capped asset read from the chain, not a mock-up |
| **Hold** | A sample holder account and how holding works. It reads no balance | It shows what an account is. This is a developer tool that pairs with Part II |
| **Audit** | A built-in `keyOf` checker that recomputes the published vector `c734ab74…` and five refusals, plus the live lock status of Mode 1, Mode 2 and Grade 2 | It does the cryptography check in your browser. "committee 1" means Mode 1 and Mode 2 are the maintainable reference contracts. "committee 0" on Grade 2 means it's permanently locked, so no one can change its rules (hybrid-6 is locked the same way) |
| **Prove** | How a local proof server is started, and the "before every send" checklist | It shows how proving stays on your own machine. This is a developer tool that pairs with Part II |
| **Spec** | The lock in plain words, the three contract addresses, and a link to MIP #462 | It's the one-page summary |

For reading and verifying, the **Sample**, **Audit** and **Spec** tabs are all you need. The **Hold** and **Prove** tabs are developer tools that go with Part II. On **Prove**, a red "Not answering" simply means no local proof server is running on this computer, which is normal when you're just looking around.

The desk is a view-and-verify page. It holds no secret and stores nothing in your browser. Sending is done with the sender in Part II, step II.4, which keeps your secrets on your own computer.

### I.2 Look up a real transaction yourself (3 minutes)

This step turns "trust us" into "check it yourself."

1. Open the evidence page: <https://github.com/BikramBiswas786/qvitrn-mode1/blob/main/EVIDENCE.md>. Every row lists a step, a block number and an **indexer transaction hash**.
2. Pick a row. Here is one to start with, a `register` call on the Mode 1 contract:
   - Transaction hash: `3a295c3d8a398e432a706bcb6aa805253c9280bb211734dfcaa88f1f9f15b5fb`
   - Block: `395563`
   - Contract: `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c`
   - Circuit: `register`
3. Open a Midnight Preview block explorer. Midnight's documentation lists them on its [Networks and environments](https://docs.midnight.network/guides/networks-and-environments) page. Midnight Explorer for Preview is at <https://preview.midnightexplorer.com>.
4. Paste the hash into the search box. A dropdown appears under the search box with a result such as "0x3a29…b5fb · Transaction · Regular · Block #395563". **Click that result.**
5. The transaction page opens. Check that the block is `395563`. The word `register` appears under **Contract Actions**.

**Two things look slightly different on the explorer:**

- The explorer puts **0x** in front of the hash, so `3a295c3d…15b5fb` shows as `0x3a295c…15b5fb`. It's the same transaction.
- The explorer shows times in **UTC**, while EVIDENCE.md uses **IST**. This transaction is at 19:43 IST in EVIDENCE.md and shows as **Dec 4, 2026, 2:13 PM UTC** on the explorer. IST is 5 hours 30 minutes ahead of UTC.

**Fallback: check it without the explorer.** If the explorer page doesn't load (for example, it asks you to wait before trying again), a developer can ask the public Midnight Preview indexer directly from a terminal. This returns the same hash, block, contract and circuit name:

```sh
curl -s https://indexer.preview.midnight.network/api/v4/graphql \
  -H 'content-type: application/json' \
  -d '{"query":"query($h: HexEncoded!){ transactions(offset:{hash:$h}){ hash block{height} contractActions{ __typename address ... on ContractCall{ entryPoint } } } }","variables":{"h":"3a295c3d8a398e432a706bcb6aa805253c9280bb211734dfcaa88f1f9f15b5fb"}}'
```

Observed:

```json
{"data":{"transactions":[{"hash":"3a295c3d8a398e432a706bcb6aa805253c9280bb211734dfcaa88f1f9f15b5fb",
  "contractActions":[{"__typename":"ContractCall",
  "address":"f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c","entryPoint":"register"}],
  "block":{"height":395563}}]}}
```

Part III, section III.3, shows more indexer lookups.

**What you just proved:** the transaction is on the public Midnight Preview chain, at the block the evidence says, calling the contract the evidence names. You can repeat this for any row.

### I.3 What a wallet does, and how a developer sets one up with you

This section explains what a wallet does. Setting one up and sending with it is something a developer does, or does with you, following Part II. To read and verify, you don't need a wallet at all. Here is what each piece does, in plain words:

| Piece | Plain words | What it's for |
|---|---|---|
| **Fee wallet** | Your Midnight wallet. It has a public address that starts with `mn_addr_preview1…` and a private seed that never leaves your computer | It pays the network fees |
| **tNIGHT** | Free test coins for the Midnight Preview network | Held in the fee wallet, they generate Dust |
| **Dust** (shown as tDUST on Preview) | The fuel Midnight uses to pay fees. Your wallet's NIGHT generates it automatically after a one-time registration | Every transaction spends a little Dust |
| **Faucet** | A website that gives out free test coins: <https://faucet.preview.midnight.network/> | It's how you get started without spending anything |
| **Q-VITRN account** | An entry inside a Q-VITRN contract, protected by your signature key plus the rotating one-time secret | This is where your tokens live, behind the shield |
| **Custody store** | A protected file on the computer that runs the sender, plus an encrypted backup sealed with a passphrase | It keeps your next secret safe before every move |

**What a developer does, in plain words:**

1. **Create the wallet.** A developer-friendly command (`npm run tester:init`, Part II) makes a fresh wallet and two Q-VITRN accounts. It shows you only the public address. The secret seed goes into a private file on your computer.
2. **Get test coins.** Open the faucet in your browser, paste the public `mn_addr_preview1…` address (not a shielded or Dust address), solve the captcha and submit. Each request sends 5,000 tNIGHT, which usually arrives within a couple of minutes. If you already use a Midnight wallet such as Lace set to Preview, you can send tNIGHT from it instead. You never need to export its seed.
3. **Let the wallet make fuel.** The run registers your coins for Dust and waits until there is enough to pay fees.
4. **Create, receive and send.** The run creates your own token contract, locks it so its rules can never be changed, issues 100 tokens and sends 40 to the second account. Every move uses the signature plus a fresh one-time secret.
5. **Get your receipts.** It writes one evidence file with every transaction id and block, which anyone can check exactly as you did in I.2.

A Midnight wallet such as Lace can hold the **fee wallet**: it keeps the tNIGHT and the tDUST that pay fees, and it can send tNIGHT to the fee-wallet address. Q-VITRN balances live as accounts inside the Q-VITRN contract. A holder's own Mode 1 or Mode 2 balance comes from `npm run read-preview`. On the desk, the Sample tab shows balances only for the four Grade 2 sample holders, and the Hold tab reads no balance.

A developer follows these steps with Part II, step II.4, which is a handful of commands. At the end, you can check every receipt together, exactly as in I.2.

---

## Part II: The Midnight path

For Midnight users and developers. Each step says what to run, what you should see and why it matters. The commands are npm scripts from `package.json` or steps from `SETUP.md` in the reference repository. Outputs marked **observed** were produced on 13 December 2026 at `8886b51`. Outputs marked **expected** come from `SETUP.md`.

### II.1 Prerequisites

| Tool | Version | Used for | Check |
|---|---|---|---|
| git | any | clone | `git --version` |
| Node.js | 22.6 or newer | everything | `node --version` |
| Python 3 + `venv` | 3.x | second, independent `keyOf` checker | `python3 --version` |
| Compact compiler | 0.37.0 | compiling profiles (II.3) and the transfer run (II.4) | `compact compile --version` |
| `xz` (`xz-utils` on Debian/Ubuntu) | any | the Compact installer unpacks a `.tar.xz` | `xz --version` |
| Docker | any | the local proof server for II.4 | `docker --version` |
| Memory | 2 GB for II.1 to II.3; 8 GB or more, plus swap, for II.4 | the spend proof | `free -g` |

### II.2 Reproduce the standard in two minutes (sends nothing)

**Why:** you confirm the cryptography, the live chain state and every published transaction yourself.

```sh
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git && cd qvitrn-mode1
npm ci
python3 -m venv .venv && . .venv/bin/activate
pip install -r checker/requirements.txt
```

Every line marked **Observed** in this guide refers to the current `main` branch.

Observed: `npm ci` added 178 packages in about 4 s, and the venv and `pip` took under 3 s. The whole install takes about 9 s on a typical fresh install.

**1. The test suite**

```sh
npm test
```

Observed with Compact 0.37.0 and `pycryptodome` installed (11 s):

```
npm test totals
  first half: 59 tests, 59 pass, 0 fail, 0 skipped (exit 0)
  second half: 78 tests, 78 pass, 0 fail, 0 skipped (exit 0)
  total: 137 tests, 137 pass, 0 fail, 0 skipped
```

Without the Compact compiler, circuit-dependent tests are skipped with their reason printed. To run the circuit tests strictly, run `npm run test:circuits` (observed: 57 tests, 57 pass, 0 fail, 0 skipped).

**2. The keyOf vector and the security refusals**

```sh
npm run keyof
```

Observed:

```
ok c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1
ok wordOf(25) 545bd83f11ea144bbad616cbd6b3b7bdc1bce29111f4d03e2c9b894750ed57ea
ok intent issue 25 9f89be7b2ded2fa22c6a7d2891141a77315828f4b1d10e30c72fe40df445b72a
refused empty next key
refused reused commitment
refused cross-contract commitment
refused Grade 2 domain
refused other account
```

The five refusals are the rules of the standard at work. A next key can't be empty, a commitment can't be reused, and a commitment can't be carried to another contract, another profile's domain or another account.

The independent Python checker gives the same result:

```sh
python checker/check-keyof.py
```

**3. The live contracts**

```sh
npm run read-preview
```

Observed (about 3 s, abridged):

```
mode1 f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c
  maintenance committee length 1 (threshold 1, counter 1)
  minter account-a
  account account-a balance 18 …
  account account-user balance 7 …
  account user balance 0 …
mode2 7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2
  maintenance committee length 1 (threshold 1, counter 1)
  account account-a balance 17 …
  account account-user balance 8 …
grade2 8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a
  maintenance committee length 0 (threshold 1, counter 1)
```

Committee length 0 on Grade 2 means the contract is **locked**: no key can ever replace its verifier keys, so its rules are fixed for good. Balances and commitments change whenever someone spends on Preview.

**4. Every published transaction**

```sh
npm run check-evidence
```

Observed (about a minute): one `ok … | block … | hash …` line per transaction, ending with:

```
found 111, missing 0, other-contract 0, unlisted 0
negative.json ok
rehearsal.json ok
```

**5. A safety gate you can learn from**

```sh
npm run hybrid4:deploy-gate
```

Observed: it prints `hybrid-4 deploy: REFUSED` with the technical reason and exits with code 2, by design. The draft hybrid-4 profile can't bind its public key to its account id in Compact 0.37.0, so the repository blocks it from ever being deployed. This is the pattern to copy: a profile that can't prove its claim never ships.

### II.3 Install Compact and compile the profiles (about 5 minutes)

**Why:** compiling is how you get the contract templates you will build on.

```sh
curl --proto '=https' --tlsv1.2 -LsSf https://github.com/midnightntwrk/compact/releases/latest/download/compact-installer.sh | sh
export PATH="$HOME/.local/bin:$PATH"
compact update 0.37.0
compact compile --version        # expected: 0.37.0 (60d8bf030 2026-12-01)
```

Compile each profile without proving keys. Each takes about 1 s and prints nothing when it succeeds:

```sh
npm run compile:mode1        # contracts/qvitrn-hybrid-3.compact     -> managed/mode1
npm run compile:mode2        # contracts/qvitrn-rev-3.compact        -> managed/mode2
npm run compile:grade2       # contracts/qvitrn-grade2.compact       -> managed/grade2
npm run compile:token1       # contracts/qvitrn-token-1.compact      -> managed/token1
npm run compile:fungible1    # contracts/qvitrn-fungible-1.compact   -> managed/fungible1
npm run compile:nft1         # contracts/qvitrn-nft-1.compact        -> managed/nft1
npm run compile:nftauth1     # contracts/qvitrn-nft-auth-1.compact   -> managed/nftauth1
npm run compile:sftet1       # contracts/qvitrn-sft-et-1.compact     -> managed/sftet1
npm run compile:governance1  # contracts/qvitrn-governance-1.compact -> managed/gov1
npm run compile:hybrid4s     # contracts/qvitrn-hybrid-4s.compact    -> managed/hybrid4s
npm run compile:hybrid4      # source compiles; the deploy gate keeps it off chain
```

Observed: the 11 core compiles above all exit 0. `package.json` has 15 `compile:*` scripts that use `--skip-zk`; the other four also compile and exit 0:

```sh
npm run compile:hybrid5      # exit 0  -> managed/hybrid5
npm run compile:hybrid6      # exit 0  -> managed/hybrid6
npm run compile:hybrid7      # exit 0  -> managed/hybrid7
npm run compile:approval7    # exit 0  -> managed/approval7
```

**hybrid-7b** (`contracts/qvitrn-hybrid-7b.compact`, listed with hybrid-7 in `docs/PROFILE-MATRIX.md`) has no npm script. Compile it directly (observed: exit 0):

```sh
compact compile --skip-zk contracts/qvitrn-hybrid-7b.compact managed/hybrid7b
```

`managed/<name>/contract/index.js` is the generated contract module.

To compile the Mode 1 proving keys, which the transfer run needs:

```sh
npm run compile:mode1:keys
ls -l managed/mode1/keys
```

Expected: 2–3 minutes. `spend.prover` is about 529 MiB (553,678,623 bytes) and `register.prover` is about 264 MiB (276,840,654 bytes). If you compile with keys, you can byte-compare your Mode 1 verifier keys with the deployed contract:

```sh
npm run check-verifier-keys -- mode1
# expected: MATCH register (3225 bytes deployed, 3225 local)
#           MATCH spend (3225 bytes deployed, 3225 local)
```

This shows that the live contract is exactly the source you just compiled.

### II.4 From wallet to a transfer of your own (about 30 to 90 minutes, mostly waiting)

**Why:** you run the whole life of a Q-VITRN asset yourself. You create a wallet, deploy your own contract, lock it, register accounts, issue and transfer, and walk away with public receipts.

This step deploys **your own** Mode 1 contract from the same `contracts/qvitrn-hybrid-3.compact` source. It never touches the reference contracts.

**1. Make a private folder and a passphrase.** The passphrase seals your encrypted backups (PBKDF2-SHA-256 + AES-256-GCM). Keep it safe, because nobody can reset it.

```sh
mkdir -p ~/.qvitrn && chmod 700 ~/.qvitrn
(umask 077 && head -c 24 /dev/urandom | base64 > ~/.qvitrn/pass.txt) && chmod 600 ~/.qvitrn/pass.txt
```

**2. Build the proving keys and start the proof server.** The proof server sees your secrets, so it runs on your own machine and is bound to 127.0.0.1. If you already built the keys in II.3, skip the compile command.

```sh
npm run compile:mode1:keys
docker run -d --name proof-server -p 127.0.0.1:6300:6300 midnightntwrk/proof-server:9.0.2
npm run proof-server:check        # expected: PASS proof server 9.0.2 at http://127.0.0.1:6300
```

Start Docker and the proof server before running the check. With no proof server listening, `proof-server:check` keeps retrying for about 90 seconds before it prints its FAIL line.

**3. Create the wallet and accounts.**

```sh
npm run tester:init
```

Expected (from `SETUP.md`; your address and stamp differ):

```
fee wallet file: /home/you/.qvitrn/wallet.json (created, mode 0600)
fee wallet Preview address: mn_addr_preview1…
Fund it with tNIGHT at https://faucet.preview.midnight.network/ (paste that address), or send tNIGHT to it from any
Preview wallet you already have (Lace set to Preview works; you do not need to export its seed).
tester file: /home/you/.qvitrn/tester.json: accounts holder-<stamp>, recipient-<stamp>
Next: npm run tester:run   (stops with the address again if the fee wallet has no tNIGHT yet; otherwise registers it for Dust and runs)
```

The command makes no network call. It creates one fee wallet and two Mode 1 accounts, `holder-…` (the issuer) and `recipient-…`, each with a name and an Ed25519 key. Both files have mode 0600, are never printed and are never overwritten, and only the public address is shown.

**4. Fund the wallet.** Paste the `mn_addr_preview1…` address into <https://faucet.preview.midnight.network/>. Each request sends 5,000 tNIGHT, 50 times the run's 100 tNIGHT minimum. Keep the whole amount in the fee wallet, because Dust is generated from the NIGHT it holds.

**5. Run it.**

```sh
QVITRN_PASSPHRASE_FILE=~/.qvitrn/pass.txt npm run tester:run
```

What the run does, in order (`scripts/tester/tester-run.mjs`):

| Step | What happens | Why |
|---|---|---|
| Guards | Checks the network is `preview`, the proof server is `9.0.2` on 127.0.0.1, there is enough memory, and the tester file exists | Nothing is sent unless the setup is right |
| Dust | Registers the fee wallet's own NIGHT for Dust and waits for 1 Dust | Fees on Midnight are paid in Dust |
| Deploy | Deploys a fresh Mode 1 contract with `holder` as the only issuer | It's your contract, separate from the reference ones |
| Seal and lock | Seals the deploy key in an encrypted backup, reads it back, then replaces the maintenance committee with an empty one and confirms length 0 on the indexer | Your contract's rules become permanent before any token exists |
| Register | Registers `holder` and `recipient`. Each opening secret is stored and sealed before its proof starts | Store-first custody |
| Issue | `holder` issues 100 tokens, which is allowed only once the lock is confirmed | No asset exists on an unlocked contract |
| Transfer | `holder` sends 40 to `recipient`, with the next secret stored and sealed before the proof | The shield in action |
| Evidence | Writes one record to `evidence/runs-YYYY-MM-DD.json` | Your public receipts |

Expected layout (from `SETUP.md`; ids, blocks and amounts differ):

```
… preview ok; proof server 9.0.2 on http://127.0.0.1:6300; 16.0 GB RAM+swap
… fee wallet mn_addr_preview1…: NIGHT 5000000000, Dust 0
… dust-register fee-wallet tx 00… block … hash …
… deploy holder-<stamp> tx 00… block … hash …
… deploy key sealed for <8 hex>… (read back and decrypted)
… lock-authority fee-wallet tx 00… block … hash …
… authority locked: maintenance committee length 0 on <8 hex>…
… register holder-<stamp> tx 00… block … hash …
… register recipient-<stamp> tx 00… block … hash …
… issue holder-<stamp> tx 00… block … hash …
… transfer holder-<stamp> tx 00… block … hash …
… DONE contract <64 hex>; evidence evidence/runs-YYYY-MM-DD.json. Verify: npm run check-evidence
```

Waits: up to 60 minutes for Dust (usually much less once the registration lands), up to 15 minutes for the deploy, and up to 10 minutes for each register or spend to show on the indexer. A re-run continues where the previous one stopped. It never deploys a second contract and never replaces a pending secret.

**6. Check your receipts.**

```sh
npm run check-evidence
```

Expected for your file: `tester file runs-YYYY-MM-DD.json: N tx found, 0 problem(s)`, then one `ok … | block … | hash …` line per transaction.

**7. Keep going with single calls** (the fee wallet pays):

```sh
npm run spend -- register --account holder-…
npm run spend -- issue --account holder-… --amount 5
npm run spend -- transfer --account holder-… --to recipient-… --amount 1
```

**8. Restore on another machine.** Your sealed backups and your passphrase are enough:

```sh
QVITRN_PASSPHRASE_FILE=~/.qvitrn/pass.txt npm run custody:restore -- --from <folder with the sealed files> --contract <your contract address>
```

If a run stopped after the deploy but before the lock, `npm run tester:lock -- --contract <address>` completes the lock from the sealed deploy key with the same passphrase.

**Prefer a hosted runner?** `.github/workflows/tester-run.yml` runs the same single-wallet flow on GitHub Actions (manual dispatch: type `preview` to confirm). It starts the proof server, adds swap and compiles the keys for you. It reads three repository secrets: `QVITRN_WALLET_SEED`, `QVITRN_TESTER_JSON` and `QVITRN_PASSPHRASE`.

### II.5 Build your own token or asset on the standard

**Step 1: Read the rule.** `docs/STANDARD.md` defines what conforms. `docs/ENFORCES.md` lists exactly what each circuit enforces. `docs/ASSET-ENVELOPE.md` defines the fields every new profile's authorization binds.

**Step 2: Pick your starting profile.**

**Name map:** the desk is the review web page. Mode 1 = `qvitrn-hybrid-3`. Mode 2 = `qvitrn-rev-3`. Grade 2 = `qvitrn-grade2`. hybrid-4s and hybrid-6 = profiles whose account id is derived from the initial secret. The shield envelope is the rotating hash lock plus the intent. Store-first means the next secret is saved and sealed before any proof is built. Committee length 0 means the contract is locked, so its rules can't be changed.

| Profile | Contract file | Circuits | Start here when you want… | Hash | Ed25519 checked in circuit | On Preview / Preprod |
|---|---|---|---|---|---|---|
| **Mode 1** | `qvitrn-hybrid-3.compact` | `register`, `spend` | the reference envelope: the contract handles fungible (issue, transfer), NFT (nft-mint, nft-move), SFT (sft-mint, sft-move) and data (data-set, data-move) moves under named accounts. The II.4 tester run exercises the fungible moves  | Keccak-256  | yes | `f125cd8d…`, plus any instance you deploy with II.4 |
| **Mode 2** | `qvitrn-rev-3.compact` | `register`, `spend` | the same families under a separate authorization domain: Mode 2 hashes with Compact `persistentHash`, which is SHA-256, and the domain `qvitrn-rev-key3`  | SHA-256 (`persistentHash`)  | yes | `7e676d25…` |
| **Grade 2** | `qvitrn-grade2.compact` | `register`, `allow`, `mint`, `spend` | a capped-supply asset whose mint needs two officer openings and two Ed25519 signatures, with permanently locked rules  | Keccak-256  | yes | `8d15ef41…` (locked) |
| **token-1** | `qvitrn-token-1.compact` | `register`, `issue`, `transfer`, `burn`, `authorizeMigration` | a versioned fungible token. The profile id and version are bound at deploy, downgrades are refused, and migration has its own authorization  | Keccak-256  | yes on `register` and `authorizeMigration`; spend paths use the hash lock and check the `ed25519` word | Preview `af84a5e8…` (no indexed burn on `af84a5e8…`; separate side-probe burn `01918bdf…`, block `514611`); Preprod `b1a55cdb…` (run `49734027026`) |
| **fungible-1** | `qvitrn-fungible-1.compact` | `register`, `issue`, `transfer`, `burn` | a minimal fungible model  | Keccak-256  | yes on `register`; spend paths use the hash lock | Preprod `acd5bc20…` (run `49734027026`) |
| **nft-1** | `qvitrn-nft-1.compact` | `register`, `createCollection`, `mint`, `freeze`, `transfer` | NFT collections with per-token keys and receipts  | Keccak-256  | yes on `register`; spend paths use the hash lock and check the `ed25519` word | Preview `915fdc5d…`; Preprod `eafe1b44…` (run `49734027026`) |
| **nft-auth-1** | `qvitrn-nft-auth-1.compact` | `register`, `grant`, `attach`, `detach` | transfer authorization attached to NFTs  | Keccak-256  | yes | Preprod `74c7bd3e…` (run `49734027026`) |
| **sft-et-1** | `qvitrn-sft-et-1.compact` | `register`, `mintLot`, `transferLot`, `closeLot`, `registerType`, `putRecord`, `retireRecord`, `moveRecord` | semi-fungible lots plus Expressed Terms records: schema-versioned, controller-owned, `no-deletion` retention, with lifecycle `unregistered → active → retired`  | Keccak-256  | yes on `register`; spend paths use the hash lock and check the `ed25519` word | Preview `33d10e68…`; Preprod `2956a31a…` (run `49734027026`) |
| **governance-1** | `qvitrn-governance-1.compact` | `enroll`, `upgrade`, `lock` | two-officer profile upgrades and a committee lock  | Keccak-256  | yes on `upgrade` (two officers); hash lock on state transitions | Preprod `2b463b81…` (run `49734027026`) |
| **hybrid-4s** | `qvitrn-hybrid-4s.compact` | `register`, `spend` | accounts derived from the initial secret (`account = keccak(…accountSeed(secret0))`), with no stored names and the scheme word `ed25519` on the account  | Keccak-256  | yes | `ca9d320d…`, `36b1f29b…` |

The same account-from-secret line continues in **hybrid-6** (`qvitrn-hybrid-6.compact`, `npm run compile:hybrid6`), which `qvitrn-core` marks `active`, deployed and locked on Preview at `58cd0ce8…`, and **hybrid-7** (`qvitrn-hybrid-7.compact`, `npm run compile:hybrid7`), live on Preview at `0e088405…` and on Preprod at `4118b4ae…` (run `49395278106`). Both use Keccak-256 and verify Ed25519 in the circuit.

**How to read the signature column.** "yes" means the spend/action circuit calls `ed25519Verify` on every move (Mode 1, Mode 2, Grade 2, hybrid-4, hybrid-4s, hybrid-5, hybrid-6, hybrid-7, hybrid-7b and nft-auth-1; hybrid-4's deploy is refused by design, `npm run hybrid4:deploy-gate` exits 2). On `token-1`, `nft-1`, and `sft-et-1`, the contract calls `ed25519Verify` on `register` (and on `authorizeMigration` for `token-1`), while spend paths open the rotating Keccak hash lock and compare the verifier word `ed25519` without calling `ed25519Verify`. On `fungible-1`, `register` calls `ed25519Verify` while spend paths use the rotating Keccak hash lock; on `governance-1`, `upgrade` calls `ed25519Verify` for both officers. `approval-7`, an approval registry kept separate from the token standard, has no signature check.

**How to read the hash column.** The hash is taken from each compiled module's `keyOf`. Every profile hashes with Keccak-256 except Mode 2, which uses Compact `persistentHash` (SHA-256 over the Compact-encoded four 32-byte words, matching MIP #462).

**Step 3: Use the integration library.** `packages/qvitrn-core` (`qvitrn-core` 0.1.0) gives a product what it needs without copying scripts or contracts:

| Export | What it gives you |
|---|---|
| `keyOf` | the Mode 1 commitment (domain `qvitrn-hybrid-key3`), checked against `c734ab74…` |
| `mode1IssueIntent` | the 13-word intent, checked against `9f89be7b…` |
| `MODE2_DOMAIN` | `qvitrn-rev-key3`, kept distinct, because a Mode 1 commitment never opens Mode 2. `qvitrn-core` computes Mode 1 keys only: its `keyOf` hashes with Keccak-256, so do not use it, even with `MODE2_DOMAIN`, for Mode 2 keys. Mode 2 keys are SHA-256 (see below) |
| profile ids and statuses | which profiles are `active`, `legacy` or `refused` |
| `lockName`, `maintenanceRecord` | standard labels for a contract's maintenance state |
| `readMaintenance(address)` | reads committee length, threshold and counter from the public Preview indexer and returns the lock label. It never touches a seed and never submits a transaction |

**Mode 2 keys are SHA-256.** In `contracts/qvitrn-rev-3.compact`, `keyOf` is `persistentHash` of (domain `qvitrn-rev-key3`, contract, account, secret), and Compact's `persistentHash` is SHA-256 over the same 128 concatenated bytes. Mode 2's `wordOf` and 13-word intent also use SHA-256, with the profile tag `qvitrn-rev-3`. Compute a Mode 2 key with SHA-256, or read it from the compiled Mode 2 module (`managed/mode2/contract/index.js`, `pureCircuits.keyOf`). Using `qvitrn-core` or `scripts/keyof.mjs` with the Mode 2 domain gives a Keccak value, which is a different number. Observed, with the published test inputs (contract `0x11…11`, account `account-a`, secret `0x07…07`):

| Mode 2 computation | Value |
|---|---|
| compiled `pureCircuits.keyOf` | `8d050c138f0a1efbbcbdb993ad82ac343eafb95379bf095fa8d5b8f44b764f6b` |
| SHA-256 of the 128 bytes | `8d050c138f0a1efbbcbdb993ad82ac343eafb95379bf095fa8d5b8f44b764f6b` |
| Keccak-256 with `MODE2_DOMAIN` (`qvitrn-core`) | `c6b1ef8a108e3967b17d598204328fea0bb95fb8e5e9a65a0574fcb5e3140cea` |

```python
# Mode 2 keyOf with the Python standard library
import hashlib
def pad(s): b = s.encode(); return b + bytes(32 - len(b))
print(hashlib.sha256(pad("qvitrn-rev-key3") + bytes.fromhex("11" * 32)
                    + pad("account-a") + bytes.fromhex("07" * 32)).hexdigest())
# 8d050c138f0a1efbbcbdb993ad82ac343eafb95379bf095fa8d5b8f44b764f6b
```

Check your build against the vectors:

```sh
npm run conformance
```

Observed: `tests 6, pass 6, fail 0`. To use the library from your own project, pack it and run its suite inside the installed package:

```sh
cd packages/qvitrn-core && npm pack                     # creates qvitrn-core-0.1.0.tgz
cd /path/to/your-project
npm install /path/to/qvitrn-core-0.1.0.tgz
npm explore qvitrn-core -- npm test
```

**Step 4: Compile, then deploy and lock your instance.** Compile your chosen profile with its `npm run compile:<profile>` script, and add `compact compile` without `--skip-zk` to build its proving keys, as `compile:mode1:keys` does for Mode 1. The repository's scripted deploy path is `tester:run` for Mode 1 (II.4). Its scripts in `scripts/tester/` (`preview.mjs` guards, `authority.mjs` lock gate, custody store-first) are the working reference for wiring any profile's compiled module into a Midnight.js deploy. Follow the same order every time: **deploy → seal the deploy key → lock the committee to empty → read the lock back → only then create assets.**

**Step 5: Follow the versioning rule.** A change to a derivation, to the intent field order or to a lock-name string is a **new profile id** and a new contract address. Old profile ids are never edited. Your users' integrations keep working, and every deployed contract keeps matching its published evidence.

**Step 6: Bind the envelope fields.** A new profile's authorization binds the fields of `docs/ASSET-ENVELOPE.md`: `protocol_id`, `profile_id`, `version`, `chain_id`, `contract_id`, `issuer_id`, `asset_family`, `asset_id`, `collection_id`, `object_id`, `schema_version`, `owner_or_holder_commitment`, `state_root`, `nonce_or_cursor` and `active_verifier_profile`. An empty field is refused, not defaulted. Each asset family has its own public domain (`qvitrn-asset-fungible`, `-nft`, `-sft`, `-et`, `-governance`, `-migration`, `-verifier`). So a fungible authorization can never be replayed as an NFT operation, and an NFT authorization can never alter an ET record.

---

## Part III: The cross-chain path

For developers from EVM chains, Hedera, Starknet or any other ecosystem who have never used Midnight or Compact. You will install the toolchain from zero, recompute the standard's values with tools you already know, read Midnight evidence with plain HTTP, and map the shield onto your own chain.

### III.1 Install from scratch (about 10 minutes)

On Debian or Ubuntu:

```sh
sudo apt-get update
sudo apt-get install -y git curl xz-utils python3 python3-venv
# Node.js 22.6 or newer: use your usual installer (nodejs.org, nvm, or your distribution), then:
node --version
```

For the Python snippet in III.2, install `pycryptodome` inside a virtual environment:

```sh
python3 -m venv .venv && . .venv/bin/activate
pip install pycryptodome
```

If you cloned the repository, `pip install -r checker/requirements.txt` installs the same pinned package.

On macOS with Homebrew: `brew install git node python xz`.

Then do **Part II, steps II.2 and II.3**. In the order you'll meet them:

- **Compact** is Midnight's smart-contract language. `compact compile` turns a `.compact` file into circuits, a JavaScript contract module and, without `--skip-zk`, proving keys.
- **Proof server** is a local service, run in Docker on 127.0.0.1:6300, that builds zero-knowledge proofs. It sees private inputs, so it always runs on your own machine.
- **Witness** is a private input to a circuit. The Q-VITRN secret is a witness, and it is never written on chain.
- **Indexer** is Midnight's public GraphQL API over the chain. The Preview indexer is at `https://indexer.preview.midnight.network/api/v4/graphql`.
- **NIGHT and Dust:** NIGHT is the token, and Dust is the fee resource that NIGHT generates.

### III.2 Recompute keyOf and the intent with your own tools

`keyOf` and the intent are plain Keccak-256 over concatenated 32-byte words in Mode 1, Grade 2 and the hybrid-4s/5/6/7 profiles. Mode 2 uses the same byte layout with SHA-256 (Part II, step II.5). Text fields are UTF-8, right-padded with zero bytes to 32 bytes. `wordOf(n)` is Keccak-256 of `n` as 8 bytes, little-endian.

**Python, with `pycryptodome` (observed: all three values match).** Needs `pip install pycryptodome` in an activated virtual environment (III.1):

```python
from Crypto.Hash import keccak

def k(b):
    h = keccak.new(digest_bits=256); h.update(b); return h.hexdigest()

def pad(s):
    b = s.encode(); return b + bytes(32 - len(b))

contract = bytes.fromhex("11" * 32)
account  = pad("account-a")
secret   = bytes.fromhex("07" * 32)
print("keyOf ", k(pad("qvitrn-hybrid-key3") + contract + account + secret))
# c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1

w25 = bytes.fromhex(k((25).to_bytes(8, "little")))
print("wordOf", w25.hex())
# 545bd83f11ea144bbad616cbd6b3b7bdc1bce29111f4d03e2c9b894750ed57ea

nxt, z = bytes.fromhex("22" * 32), bytes(32)
intent = (pad("qvitrn-hybrid-3") + pad("midnight-preview") + contract + account
          + pad("qvitrn") + pad("fungible") + pad("state-0") + z + z
          + pad("issue") + w25 + pad("nonce-0") + nxt)
print("intent", k(intent))
# 9f89be7b2ded2fa22c6a7d2891141a77315828f4b1d10e30c72fe40df445b72a
```

**JavaScript:** `scripts/keyof.mjs` is a dependency-light port that uses only `keccak_256` from `@noble/hashes`. It can also compute a commitment for your own test inputs:

```sh
node scripts/keyof.mjs --contract 1111111111111111111111111111111111111111111111111111111111111111 --account account-a --secret 0707070707070707070707070707070707070707070707070707070707070707
# c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1
```

Use test values only. Never pass a live secret on a command line.

**Solidity (observed with solc 0.8.26 in a local in-memory EVM: matches `c734ab74…`):** `bytes32("…")` is left-aligned and zero-padded, which is the same as `pad`. So the commitment is:

```solidity
bytes32 commitment = keccak256(abi.encodePacked(
    bytes32("qvitrn-hybrid-key3"), contractId, bytes32("account-a"), secret
));
```

For `wordOf`, reverse the 8 bytes of `uint64(amount)` into little-endian order before hashing.

**Solidity, the full Mode 1 intent (13 words).** Observed: with solc 0.8.26, this file compiles when `viaIR` and the optimizer are on, and running it in a local in-memory EVM returns `c734ab74…`, `545bd83f…` and `9f89be7b…`, the three published vectors. Compiled with the default settings, it stops with `Stack too deep. Try compiling with --via-ir`, so compile it with `solc --via-ir --optimize QVitrnVectors.sol`.

```solidity
// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.20;

contract QVitrnVectors {
    function keyOf(bytes32 contractId, bytes32 account, bytes32 secret) public pure returns (bytes32) {
        return keccak256(abi.encodePacked(bytes32("qvitrn-hybrid-key3"), contractId, account, secret));
    }

    function mode2KeyOf(bytes32 contractId, bytes32 account, bytes32 secret) public pure returns (bytes32) {
        return sha256(abi.encodePacked(bytes32("qvitrn-rev-key3"), contractId, account, secret));
    }

    function wordOf(uint64 n) public pure returns (bytes32) {
        bytes8 le;
        for (uint256 i = 0; i < 8; i++) {
            le |= bytes8(uint64(uint8(n >> (8 * i))) << (56 - 8 * i));
        }
        return keccak256(abi.encodePacked(le));
    }

    function intentIssue25(bytes32 contractId, bytes32 account, bytes32 nextKey) public pure returns (bytes32) {
        return keccak256(abi.encodePacked(
            bytes32("qvitrn-hybrid-3"),
            bytes32("midnight-preview"),
            contractId,
            account,
            bytes32("qvitrn"),
            bytes32("fungible"),
            bytes32("state-0"),
            bytes32(0),
            bytes32(0),
            bytes32("issue"),
            wordOf(25),
            bytes32("nonce-0"),
            nextKey
        ));
    }
}
```

`keyOf` reproduces Mode 1 (`c734ab74…`), `mode2KeyOf` reproduces Mode 2 (`8d050c13…`), and `intentIssue25` reproduces the Mode 1 issue-25 intent (`9f89be7b…`).

**Use the refusals as your acceptance tests.** A conforming implementation on any chain must refuse each of these:

| Refusal | Rule |
|---|---|
| empty next key | a move must commit to a real next secret |
| reused commitment | the next key can't equal the current one |
| cross-contract commitment | the contract address is inside the hash |
| other profile's domain | the domain string is inside the hash |
| other account | the account id is inside the hash |

The JSON vectors are in `checker/vectors-hybrid3.json`.

### III.3 Read Midnight evidence over plain HTTP

You don't need Node to check a Q-VITRN transaction. The indexer is GraphQL over HTTPS.

**Look up a transaction by its identifier** (observed result shown):

```sh
curl -s https://indexer.preview.midnight.network/api/v4/graphql \
  -H 'content-type: application/json' \
  -d '{"query":"query($i: HexEncoded!){ transactions(offset:{identifier:$i}){ hash block{height timestamp} contractActions{ __typename address ... on ContractCall{ entryPoint } } } }","variables":{"i":"00ea7261c7744bc76fda386ca1bdc09c9f0960f3bd8a95d437e28ebc2fad80c9da"}}'
```

```json
{"data":{"transactions":[{"hash":"3a295c3d8a398e432a706bcb6aa805253c9280bb211734dfcaa88f1f9f15b5fb",
  "contractActions":[{"__typename":"ContractCall",
  "address":"f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c","entryPoint":"register"}],
  "block":{"height":395563,"timestamp":1796393592000}}]}}
```

**Check a contract's lock** (observed for Grade 2):

```sh
curl -s https://indexer.preview.midnight.network/api/v4/graphql \
  -H 'content-type: application/json' \
  -d '{"query":"{ contract(address:\"8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a\"){ maintenanceAuthority { threshold counter committee { kind } } } }"}'
# {"data":{"contract":{"maintenanceAuthority":{"threshold":1,"counter":1,"committee":[]}}}}
```

An empty `committee` means the contract is locked.

**The evidence format.** `evidence/runs.json` is `{ "note", "runs": [...] }`. Each run carries `run`, `label`, `profile`, `compiler`, `contract` and `deployTx`, plus `calls`, where each call has a `step` (such as `register`, `issue` or `maintenance-authority-update`), an optional `account`, `op` and `amount`, and `tx`, the 33-byte transaction identifier. **Identifier or hash?** The `tx` value is a transaction *identifier*, 33 bytes starting with `00`. The indexer *hash* is a different 32-byte value for the same transaction. `EVIDENCE.md` and explorers use the hash. Example, observed: identifier `0064fea128f190aa0a90b61a323eed3f1b8538604cf7a63eb881916bae0c2c1e3c` resolves on the indexer to hash `f956fff2225abdb2949af7e7b17abb0ada9818aa93a0e29dd7e01a0005cf8012` (block 395627). Look up by `offset: { identifier }` with the identifier, or by `offset: { hash }` with the hash. A real Mode 1 entry, abridged:

```json
{
  "run": "47347481270",
  "label": "Mode 1 deploy and lifecycle",
  "profile": "hybrid(default)",
  "compiler": "0.36.1",
  "contract": "f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c",
  "deployTx": "0054dd0e2a7b88bc49096b8281673f373e9f6084e551f9e3cec694b6afacae5a52",
  "calls": [
    { "step": "maintenance-authority-update", "type": "ContractUpdate",
      "tx": "00df811decb28e5e54f65b3630631b86781179ef273e80985a47578f56e48d0e6b" },
    { "step": "register", "tx": "00ea7261c7744bc76fda386ca1bdc09c9f0960f3bd8a95d437e28ebc2fad80c9da" },
    { "step": "issue", "tx": "0064fea128f190aa0a90b61a323eed3f1b8538604cf7a63eb881916bae0c2c1e3c" }
  ]
}
```

A self-run record (`evidence/runs-YYYY-MM-DD.json`, written by `tester:run`) adds `"deploy": "tester, non-canonical"`, a boolean `conforming` (`true` only once committee length 0 was read back), `feeWallets: 1`, `token: "fungible"`, `fundedBy` and `accounts`. Each entry carries `op`, `account`, `amount`, `tx`, `indexerHash` and block. No seed, key or secret is ever written to an evidence file.

**To carry the format to your chain**, keep the same shape and swap the lookup: `tx` becomes your chain's transaction id, and the checker queries your explorer API or node for block, hash and called method. The rule that makes it trustworthy carries over unchanged: every listed id must be found, and every action on a listed contract must be listed.

### III.4 Bringing the shield to your ecosystem

The shield is a pattern any chain can host if it can check a **hash preimage** and a **signature over the full intent** in the same transaction, and store one 32-byte commitment per account.

```mermaid
flowchart LR
    A["Account state<br/>commitment = keccak(domain‖contract‖account‖secret)"] --> B{"Move request"}
    B --> C["Check: keccak(domain‖contract‖account‖secret) = commitment"]
    B --> D["Check: signature over intent digest"]
    C --> E{"Both pass?"}
    D --> E
    E -- yes --> F["Store nextKey, apply asset change"]
    E -- no --> G["Revert: nothing moves"]
```

**The adoption checklist** (the same rules the Midnight profiles enforce):

1. Store one commitment per account: `keccak256(domain ‖ contract ‖ account ‖ secret)`, with your own profile domain string.
2. On every move, require the preimage and check it against the commitment.
3. Require a signature over a digest of the full intent: chain, contract, account, asset, token, previous state, recipient, data, op, amount, nonce and next key.
4. Require a next key that is not empty and not equal to the current commitment, and store it in the same state change.
5. Bind the contract address and chain id into both hashes, so nothing replays across contracts or chains.
6. Give every behavior change a new profile id. Never edit a deployed profile.
7. Lock upgrade authority, or put it under explicit governance, before any asset is created.
8. Store the next secret ahead of the proof: write and seal it before building the transaction.
9. Publish vectors, and publish an evidence file that anyone can re-check against your chain.

**How the pattern maps onto common hosts.** This is a design mapping: the reference repository contains the Midnight implementation, and the rows below show how each host expresses the same two checks.

| Host | Hash half | Signature half | Note |
|---|---|---|---|
| **EVM chains** | `keccak256` is native, so the commitment and intent recompute byte for byte as in III.2 | when you mirror one of the profiles that verify Ed25519 in the circuit (Mode 1, Mode 2, Grade 2, hybrid-4s, hybrid-5, hybrid-6, hybrid-7, hybrid-7b, nft-auth-1), the contract verifies Ed25519 over the intent digest, or binds the account's native transaction signature to the same digest. Mode 2 uses SHA-256, which EVM chains provide natively. A port of `token-1`, `nft-1`, or `sft-et-1` verifies Ed25519 on `register` (and `authorizeMigration` on `token-1`), while spend paths enforce the rotating preimage and compare the `ed25519` verifier word; `fungible-1` checks Ed25519 on `register` and `governance-1` checks two officer Ed25519 signatures on `upgrade` | a reveal-style port exposes the preimage while the transaction is pending; bind the new commitment and the intent in the same call, or use commit-reveal |
| **Hedera** | via the EVM-compatible smart contract service, as for EVM chains | Hedera accounts already support Ed25519 keys, so the same key type can authorize the move | the commitment and rotation logic live in the contract |
| **Starknet** | Cairo's core library provides Keccak-256. Keep the byte order identical to the vectors | the account abstraction model lets the account contract enforce the hash lock and the signature together | validate against `checker/vectors-hybrid3.json` before deploying |

On Midnight, the secret is a zero-knowledge witness: it never leaves the prover, and the transaction carries only the zk proof and the next commitment to the chain.

**Test it the Q-VITRN way on your chain:** reproduce the three vectors, implement the five refusals as failing tests, run one register-issue-transfer cycle on your chain's test environment, and publish the evidence file in the III.3 shape.

---

## Troubleshooting

| What you see | Cause | Fix |
|---|---|---|
| `npm test` errors on `--experimental-strip-types`, or `EBADENGINE` | Node older than 22.6 | install a current Node (22.6+) |
| `python3 -m venv` fails on Ubuntu | the venv module isn't installed | `sudo apt install python3-venv` |
| `ModuleNotFoundError: Crypto` | `pycryptodome` is missing in the venv | `pip install -r checker/requirements.txt` inside the activated venv (not `pycrypto`) |
| `npm test` shows 4 skipped | the Compact compiler isn't on `PATH` | install Compact (II.3), or run `npm run test:circuits` to require it |
| an older page quotes "92 tests" or "118 tests" | those counts predate newer suites | 137 is the current total (plus 57 strict circuit tests) |
| `compact: command not found` | the installer's bin folder isn't on `PATH` | `export PATH="$HOME/.local/bin:$PATH"`, or open a new shell |
| the Compact installer stops while unpacking | `xz` is missing | `sudo apt-get install xz-utils` (Debian/Ubuntu) or `brew install xz`, then rerun |
| a compile prints nothing | that is success | check `managed/<name>/contract/index.js` exists |
| `compact compile --version` isn't 0.37.0 | another compiler is the default | `compact update 0.37.0` |
| `npm install` mentions install scripts for `classic-level` or `msgpackr-extract` | an npm 11 notice | nothing to do. Verification steps don't use them |
| `compile:mode1:keys` is killed or very slow | not enough memory | close other programs or add swap. It needs several GB |
| `npm run test:circuits` takes longer the first time | `managed/` is git-ignored and starts empty, so profiles compile on demand | wait for compilation to finish (observed: 57 tests, 57 pass, 0 fail, 0 skipped) |
| `check-evidence` shows `missing` above 0 | the indexer didn't answer for some lookups | rerun |
| `read-preview` shows different balances | someone spent on Preview since this was written | expected: the rules still apply |
| the faucet rejects your address | a shielded or Dust address was pasted | paste the unshielded `mn_addr_preview1…` address. The faucet has a captcha, so use a browser |
| `REFUSED: no proof server answered at http://127.0.0.1:6300/version` | the proof server isn't running | start it (II.4 step 2), then `npm run proof-server:check` |
| `REFUSED: … GB RAM+swap` | under about 7.5 GB of RAM plus swap | add swap, or use the GitHub Actions workflow |
| `Set QVITRN_PASSPHRASE_FILE …` | no passphrase given | create `~/.qvitrn/pass.txt` (II.4 step 1) and pass it |
| `REFUSED: … is readable by other users` | the file mode is too open | `chmod 600 <file>` |
| `The fee wallet holds … NIGHT units; this run needs at least …` | the funds haven't arrived yet | wait a few minutes and rerun. Nothing was sent |
| `The fee wallet has no Dust yet` | Dust is still generating | rerun later. The registration is kept |
| `EADDRINUSE` from `npm run desk` | port 8080 is taken | `PORT=9000 npm run desk` |
| the hosted desk says the proof server isn't answering | the browser's local-network permission or CORS | use the local desk, `npm run desk`, which forwards to 127.0.0.1:6300 itself |

---

## Roadmap

Q-VITRN is live on Midnight Preview, with 111 verifiable on-chain records and the full verify, build and transfer toolchain in place. These are the next milestones:

| Milestone | What it brings | Groundwork already in place |
|---|---|---|
| **External audit** | an independent security review of the spend circuits, Keccak-plus-Ed25519 gate, Hybrid-7 verifier hatch, Keel bind, custody library and tooling (not yet commissioned or complete) | audit scope (`docs/audit-scope.md`), bounty scope (`docs/bounty-scope.md`), repository audit (`docs/AUDIT.md`), threat model (`docs/threat-model.md`) and the 137-test suite (plus 57 strict circuit tests) |
| **Pilot** | a pilot deployment using the standard end to end | locked-rule contracts (Grade 2, hybrid-6), store-first custody, sealed backups and the evidence checker |
| **Preprod & Preview governance** | the profiles running on Midnight Preprod and Preview | indexed Preprod suite (`evidence/preprod-suite.json`, run `49734027026`: `token-1`, `nft-1`, `sft-et-1`, `fungible-1`, `nft-auth-1`, `governance-1`), Preprod `hybrid-7` (`4118b4ae…`, run `49395278106`), Preview three-gaps mechanism proofs (`evidence/three-gaps-preview.json`: `reader-7` `91c9370f…` and `continuity-pin` `ac46d932…` stay untouched), Preview 2-of-3 `auth-pin` (`evidence/auth-pin-preview.json`, `d14a2b39…`, blocks `626600`, `626607`, `626922`, `627019`, `627138`), and Preview `token-1` side probe (`evidence/side-probe-token1.json`, `01918bdf…`, block `514611`; original `af84a5e8…` still has no indexed burn) |
| **Mainnet** | live assets protected by the post-quantum hybrid shield | the versioning rule, so every mainnet profile ships as a fixed, evidence-backed contract |
| **Grade 2 dual control** | each officer's approval built and submitted by a separate party, so the two officers act independently | Grade 2's two-officer mint and committee lock, governance-1's two-officer upgrade circuits, and the Grade 2s profile |
| **Receipt v1 encoding rule** | a written rule for how a 32-byte contract id is written in receipt JSON, so every porter encodes it the same way | receipt v1 (`scripts/refclient/receipt.mjs`, `docs/ENVELOPE-OPS.md`) accepts 32 raw bytes or a text name padded to 32 bytes; its fixtures use text names such as `contract-token` |
| **Phone wallet** | holding and moving Q-VITRN assets from a phone | the desktop custody library (store-first, OS keychain support, AES-256-GCM sealed backups, `custody:restore`) and the desk interface |
| **Reference EVM contract** | a reference contract on an EVM test environment with the same rotating hash lock | `keyOf` and the intent already reproduce byte for byte in Solidity (Part III, section III.2) |

The standard itself grows by new profiles. When Midnight's proving stack gains a native post-quantum verification path, a native-PQ profile joins the family as a new row with its own evidence, without disturbing any deployed contract.

---

## Reference

### Contracts on Midnight Preview

| Profile | Address | Source | Lock |
|---|---|---|---|
| Mode 1 | `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c` | `contracts/qvitrn-hybrid-3.compact` | maintenance committee: 1 key |
| Mode 2 | `7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2` | `contracts/qvitrn-rev-3.compact` | maintenance committee: 1 key |
| Grade 2 | `8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a` | `contracts/qvitrn-grade2.compact` | locked (committee empty) |
| hybrid-6 | `58cd0ce8382a5deec409cd81c26ca4162ac7567d0b2fb4dc87ae9e0011c342df` | `contracts/qvitrn-hybrid-6.compact` | locked (committee empty) |

Mode 1's `register` and `spend` verifier keys byte-match a Compact 0.37.0 compile of its source (`npm run check-verifier-keys -- mode1`).

### Commands

| Command | What it does | Sends a transaction? |
|---|---|---|
| `npm test` | full suite, 137 tests | no |
| `npm run test:circuits` | 57 circuit tests with Compact required | no |
| `npm run keyof` | published vector, intent and 5 refusals | no |
| `npm run read-preview` | live committees, balances and commitments | no (read-only) |
| `npm run check-evidence` | re-checks every listed transaction on the indexer | no (read-only) |
| `npm run check-verifier-keys -- mode1` | compares compiled and deployed verifier keys | no (read-only) |
| `npm run conformance` | `qvitrn-core` suite | no |
| `npm run hybrid4:deploy-gate` | demonstrates the deploy refusal (exit 2) | no |
| `npm run compile:<profile>` | compiles a profile (`mode1`, `mode2`, `grade2`, `token1`, `fungible1`, `nft1`, `nftauth1`, `sftet1`, `governance1`, `hybrid4s`, `hybrid6` and more) | no |
| `npm run compile:mode1:keys` | Mode 1 with proving keys | no |
| `npm run desk` | desk page on `http://127.0.0.1:8080/` | no |
| `npm run desk-cli` | custody CLI: store and check a next secret | no |
| `npm run proof-server:check` | confirms proof server 9.0.2 on loopback | no |
| `npm run tester:init` | creates the fee wallet and two accounts and prints the public address | no |
| `npm run tester:run` | Dust, deploy, lock, register, issue and transfer, then evidence | **yes, on Preview** |
| `npm run spend -- <register\|issue\|transfer> …` | single calls on your contract | **yes, on Preview** |
| `npm run tester:lock -- --contract <address>` | completes the lock from the sealed deploy key | **yes, on Preview** |
| `npm run custody:restore -- --from <dir> --contract <address>` | restores accounts from sealed backups | no |

### Links

- Reference repository: <https://github.com/BikramBiswas786/qvitrn-mode1>
- Setup guide: <https://github.com/BikramBiswas786/qvitrn-mode1/blob/main/SETUP.md>
- Evidence: <https://github.com/BikramBiswas786/qvitrn-mode1/blob/main/EVIDENCE.md>
- Proposal, MIP #462: <https://github.com/midnightntwrk/midnight-improvement-proposals/pull/462>
- Desk: <https://qvitrn-mode1-desk.netlify.app> · <https://qvitrn-standard.netlify.app>
- Preview faucet: <https://faucet.preview.midnight.network/>
- Preview indexer (GraphQL): `https://indexer.preview.midnight.network/api/v4/graphql`
- Midnight networks and explorers: <https://docs.midnight.network/guides/networks-and-environments>
- Compact installer: <https://github.com/midnightntwrk/compact/releases/latest/download/compact-installer.sh>

### Glossary

| Term | Meaning |
|---|---|
| **Commitment / keyOf** | the hash of domain, contract, account and secret: the hash lock stored for each account. Keccak-256 in Mode 1 and the Keccak profiles; SHA-256 in Mode 2 |
| **Preimage** | the secret that hashes to the commitment |
| **Next key** | the commitment to the next secret, written by every spend |
| **Intent** | the 13-word digest the Ed25519 signature covers |
| **Profile** | one contract design with fixed domains, its own evidence and its own claim |
| **Maintenance committee** | the Midnight authority that could replace a contract's verifier keys. Empty means locked |
| **Store-first** | the custody rule: write and seal the next secret before building any proof |
| **Dust** | Midnight's fee resource, generated by NIGHT |
| **Proof server** | the local service that builds zero-knowledge proofs, on 127.0.0.1:6300 |
| **ET (Expressed Terms)** | schema-versioned, controller-owned records in `sft-et-1` |

---

*Q-VITRN is designed and maintained by Bikram Biswas.*
