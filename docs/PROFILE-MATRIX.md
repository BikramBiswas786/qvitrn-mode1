# Q-VITRN Profile Matrix

Q-VITRN is multi-profile. Evidence, contracts, maintenance authorities, and READY status are profile-specific. Mode 1 evidence does not grant READY to other profiles.

| Profile | Contract | Hash / domain | Repo / surface | Status notes |
|---------|----------|---------------|----------------|--------------|
| Mode 1 / hybrid-3 | qvitrn-hybrid-3.compact | keccak256 "qvitrn-hybrid-key3" | qvitrn-mode1 (this repo) | Frozen compatibility baseline. Preview evidence exists. |
| Mode 2 / rev-3 | qvitrn-rev-3.compact | persistentHash "qvitrn-rev-key3" | https://github.com/BikramBiswas786/qvitrn-mode2 | Separate. Own evidence required. |
| hybrid-4 (proposed) | qvitrn-hybrid-4.compact (in MIP) | keccak "key4", derived account | MIP #462 only; not deployed | Not compiled/deployed. |
| Grade 1 | TBD | TBD | https://github.com/BikramBiswas786/qvitrn-grade1 | Placeholder. Contract not specified. |
| Grade 2 | qvitrn-grade2.compact | qvitrn-g2-* dual officer | https://github.com/BikramBiswas786/qvitrn-grade2 | Separate dual-officer / cap profile. |
| token-1 | qvitrn-token-1.compact | versioned, namespaced | this repo (agent boundary) | Compiles; not deployed. |
| Asset models (fungible/NFT/SFT/ET/gov) | qvitrn-*-1.compact | local simulations | this repo | Local vectors only; not chain evidence. |

Rules:
- Do not mutate historical Mode 1.
- Do not relabel Preview evidence as Preprod or another profile.
- Each profile keeps its own evidence index, test commands, and acceptance criteria.
- No mainnet without accepted-protocol status + explicit authorization.
