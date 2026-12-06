# Institutional custody

Evidence level: L0 design. Not built as an HSM integration.

Ed25519 on an HSM is a requirement, not a completed integration. An opt-in Shamir-style split of the seed across custodians must not become an issuer override and must not spend holder assets outside the declared conditions. A key ceremony and a quarterly recovery drill are procedures still to be run. The institution runs its own prover. A 90-day CI artifact is not the only backup.
