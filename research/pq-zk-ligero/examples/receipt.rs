//! Writes the committed bench receipt. The opened rows stay out of git.
use pq_zk_ligero::{key_of, proof_byte_len, prove, verify, Statement};
use std::time::Instant;

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn main() {
    let secret = [14u8; 32];
    let domain = [11u8; 32];
    let contract = [12u8; 32];
    let account = [13u8; 32];
    let statement = Statement {
        domain,
        contract,
        account,
        key_of: key_of(&domain, &contract, &account, &secret),
    };
    let started = Instant::now();
    let proof = prove(&statement, &secret).expect("honest proof");
    let prove_ms = started.elapsed().as_millis();
    let started = Instant::now();
    let ok = verify(&statement, &proof);
    let verify_ms = started.elapsed().as_millis();
    if !ok {
        panic!("verifier rejected the honest proof");
    }
    let mut bad = statement.clone();
    bad.key_of[0] ^= 0xff;
    let wrong_key_refused = prove(&bad, &secret).is_err() && !verify(&bad, &proof);
    let out = serde_json_min(
        &hex(&statement.key_of),
        &hex(&proof.row_root),
        &hex(&proof.p_root),
        &hex(&proof.q_root),
        proof_byte_len(&proof),
        prove_ms,
        verify_ms,
        wrong_key_refused,
        proof.queries.len(),
        proof.fri_p.len(),
    );
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../docs/pq-zk-ligero-bench.json");
    std::fs::write(&path, out).expect("write bench");
    println!("wrote {} prove_ms={prove_ms} verify_ms={verify_ms}", path.display());
}

fn serde_json_min(
    key_of: &str,
    row_root: &str,
    p_root: &str,
    q_root: &str,
    proof_bytes: usize,
    prove_ms: u128,
    verify_ms: u128,
    wrong_key_refused: bool,
    queries: usize,
    fri_layers: usize,
) -> String {
    format!(
        r#"{{
  "system": "hash-only FRI over Keccak-256",
  "field": "Goldilocks 0xFFFFFFFF00000001",
  "elliptic_curves": 0,
  "pairings": 0,
  "trusted_setup": false,
  "trace_rows": 32,
  "lde_domain": 256,
  "width": 9600,
  "keccak_f_rounds": 24,
  "queries": {queries},
  "fri_fold": "256 to 4",
  "fri_layers_per_poly": {fri_layers},
  "degree_bound": 128,
  "soundness": "at most (128/256)^8 = 2^-8",
  "soundness_bits_at_most": 8,
  "key_of": "{key_of}",
  "row_root": "{row_root}",
  "p_root": "{p_root}",
  "q_root": "{q_root}",
  "proof_bytes": {proof_bytes},
  "prove_ms": {prove_ms},
  "verify_ms": {verify_ms},
  "wrong_key_refused": {wrong_key_refused},
  "statement": "keccak256(domain || contract || account || secret) == key_of",
  "not": [
    "128-bit soundness",
    "a Compact proving key",
    "a replacement for Midnight's elliptic-curve SNARK",
    "ML-DSA",
    "an accepted MIP"
  ]
}}
"#
    )
}
