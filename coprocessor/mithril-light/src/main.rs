//! Mithril light client for the Keel recovery on Cardano Preprod.
//!
//! This checks a Mithril v2 block proof and a Mithril v2 transaction proof, then
//! checks that both proofs are signed by a certificate whose chain ends at the
//! published release-preprod genesis verification key. It refuses the result
//! unless the certified tip is at least CARDANO_K blocks after the recovery block.
//!
//! It does not re-check a Praos VRF or a KES signature. Those bytes are not in
//! the Mithril proof. It does not spend Keel. Compact does not verify this
//! certificate. This is not mainnet.

use mithril_client::{AggregatorDiscoveryType, ClientBuilder, GenesisVerificationKey, MessageBuilder};
use sha3::{Digest, Keccak256};
use std::env;
use std::fs;
use std::process::ExitCode;

const AGGREGATOR: &str = "https://aggregator.release-preprod.api.mithril.network/aggregator";
const GENESIS_VKEY: &str = "5b3132372c37332c3132342c3136312c362c3133372c3133312c3231332c3230372c3131372c3139382c38352c3137362c3139392c3136322c3234312c36382c3132332c3131392c3134352c31332c3233322c3234332c34392c3232392c322c3234392c3230352c3230352c33392c3233352c34345d";
const CARDANO_K: u64 = 2_160;

#[derive(Debug)]
struct Case {
    firewall: String,
    keel: String,
    block: String,
    recover: String,
    height: u64,
}

fn published() -> Case {
    Case {
        firewall: "6a952eb45a1c2ed0fccabaf78b1cd9fbbf77f6c07c3cd2101eb3e201".to_string(),
        keel: "faaffac2408b90269b4b997cbaefc5e255271aa2a376858d9242cc0c318f260f".to_string(),
        block: "56414fd37866632c0256d92585fc0cb80cc0c405d164da43e05bbe97d4a14d4c".to_string(),
        recover: "02b499a70d0cf236868052aab0477d49c4038c2f920fe10a698b7b94c64b4919".to_string(),
        height: 5_535_995,
    }
}

fn hex_field(value: &serde_json::Value, name: &str, bytes: usize) -> Result<String, String> {
    let text = value
        .get(name)
        .and_then(|item| item.as_str())
        .ok_or_else(|| format!("case is missing {name}"))?;
    let raw = hex::decode(text).map_err(|_| format!("{name} is not hex"))?;
    if raw.len() != bytes && !(name == "firewall" && !raw.is_empty() && raw.len() <= 32) {
        return Err(format!("{name} has the wrong length"));
    }
    Ok(text.to_ascii_lowercase())
}

fn load_case(path: &str) -> Result<Case, String> {
    let text = fs::read_to_string(path).map_err(|error| format!("case file: {error}"))?;
    let value: serde_json::Value = serde_json::from_str(&text).map_err(|error| format!("case json: {error}"))?;
    if value.get("network").and_then(|item| item.as_str()) != Some("preprod") {
        return Err("case network must be preprod".to_string());
    }
    let k = value.get("cardanoK").and_then(|item| item.as_u64()).unwrap_or(CARDANO_K);
    if k < CARDANO_K {
        return Err(format!("cardanoK {k} is under {CARDANO_K}"));
    }
    Ok(Case {
        firewall: hex_field(&value, "firewall", 0)?,
        keel: hex_field(&value, "keelDigest", 32)?,
        block: hex_field(&value, "blockHash", 32)?,
        recover: hex_field(&value, "recoverTx", 32)?,
        height: value
            .get("recoverHeight")
            .and_then(|item| item.as_u64())
            .ok_or("case is missing recoverHeight")?,
    })
}

fn arguments() -> Result<(Case, Option<String>), String> {
    let args: Vec<String> = env::args().skip(1).collect();
    if args.iter().any(|arg| arg == "--case") {
        let mut case_path = None;
        let mut out = None;
        let mut i = 0;
        while i < args.len() {
            match args[i].as_str() {
                "--case" => {
                    i += 1;
                    case_path = Some(args.get(i).cloned().ok_or("missing --case path")?);
                }
                "--out" => {
                    i += 1;
                    out = Some(args.get(i).cloned().ok_or("missing --out path")?);
                }
                other => return Err(format!("unknown argument {other}")),
            }
            i += 1;
        }
        let path = case_path.ok_or("missing --case path")?;
        return Ok((load_case(&path)?, out));
    }
    if args.iter().any(|arg| arg.starts_with("--")) {
        return Err("usage: mithril-light [out.json] | mithril-light --case vault.json [--out out.json]".to_string());
    }
    if args.len() > 1 {
        return Err("one output path, or --case".to_string());
    }
    Ok((published(), args.first().cloned()))
}

fn keccak(bytes: &[u8]) -> [u8; 32] {
    let mut hasher = Keccak256::new();
    hasher.update(bytes);
    hasher.finalize().into()
}

fn midnight_bound(firewall: &str, keel: &str) -> [u8; 32] {
    let mut padded = firewall.to_string();
    while padded.len() < 64 {
        padded.push('0');
    }
    let mut msg = hex::decode(&padded).expect("firewall hex");
    msg.extend(hex::decode(keel).expect("keel hex"));
    keccak(&msg)
}

fn journal(bound: &[u8; 32], block_hash: &str) -> [u8; 32] {
    let hash = hex::decode(block_hash).expect("block hash");
    let mut msg = [0u8; 64];
    msg[..32].copy_from_slice(bound);
    msg[32..].copy_from_slice(&hash);
    keccak(&msg)
}

#[tokio::main]
async fn main() -> ExitCode {
    let (case, out_path) = match arguments() {
        Ok(parsed) => parsed,
        Err(error) => {
            eprintln!("{error}");
            return ExitCode::from(1);
        }
    };
    let bound = midnight_bound(&case.firewall, &case.keel);
    let bound_hex = hex::encode(bound);

    let client = match ClientBuilder::new(AggregatorDiscoveryType::url(AGGREGATOR))
        .set_genesis_verification_key(GenesisVerificationKey::json_hex(GENESIS_VKEY))
        .build()
    {
        Ok(client) => client,
        Err(error) => {
            eprintln!("client build failed: {error}");
            return ExitCode::from(1);
        }
    };

    let block_proof = match client.cardano_block().get_proof(&[&case.block]).await {
        Ok(proof) => proof,
        Err(error) => {
            eprintln!("block proof fetch failed: {error}");
            return ExitCode::from(1);
        }
    };
    if !block_proof.non_certified_blocks.is_empty() {
        eprintln!("block was not certified");
        return ExitCode::from(1);
    }
    let verified_blocks = match block_proof.verify() {
        Ok(verified) => verified,
        Err(error) => {
            eprintln!("block proof refused: {error}");
            return ExitCode::from(1);
        }
    };
    let block_certificate = match client
        .certificate()
        .verify_chain(verified_blocks.certificate_hash())
        .await
    {
        Ok(certificate) => certificate,
        Err(error) => {
            eprintln!("block certificate chain refused: {error}");
            return ExitCode::from(1);
        }
    };
    let block_message =
        MessageBuilder::new().compute_cardano_blocks_proofs_message(&block_certificate, &verified_blocks);
    if !block_certificate.match_message(&block_message) {
        eprintln!("block proof is not the message the certificate signed");
        return ExitCode::from(1);
    }

    let tx_proof = match client.cardano_transaction_v2().get_proof(&[&case.recover]).await {
        Ok(proof) => proof,
        Err(error) => {
            eprintln!("transaction proof fetch failed: {error}");
            return ExitCode::from(1);
        }
    };
    if !tx_proof.non_certified_transactions.is_empty() {
        eprintln!("recovery transaction was not certified");
        return ExitCode::from(1);
    }
    let verified_txs = match tx_proof.verify() {
        Ok(verified) => verified,
        Err(error) => {
            eprintln!("transaction proof refused: {error}");
            return ExitCode::from(1);
        }
    };
    let tx_certificate = match client
        .certificate()
        .verify_chain(verified_txs.certificate_hash())
        .await
    {
        Ok(certificate) => certificate,
        Err(error) => {
            eprintln!("transaction certificate chain refused: {error}");
            return ExitCode::from(1);
        }
    };
    let tx_message = MessageBuilder::new()
        .compute_cardano_transactions_proofs_v2_message(&tx_certificate, &verified_txs);
    if !tx_certificate.match_message(&tx_message) {
        eprintln!("transaction proof is not the message the certificate signed");
        return ExitCode::from(1);
    }

    let block = verified_blocks
        .certified_blocks()
        .iter()
        .find(|item| item.block_hash == case.block)
        .expect("certified block list");
    let tx = verified_txs
        .certified_transactions()
        .iter()
        .find(|item| item.transaction_hash == case.recover)
        .expect("certified transaction list");
    if tx.block_hash != case.block || block.block_hash != case.block {
        eprintln!("certified hash is not the recovery block");
        return ExitCode::from(1);
    }
    if block.block_number != case.height || tx.block_number != case.height {
        eprintln!("certified height is not the recovery height");
        return ExitCode::from(1);
    }
    let block_certificate_hash = verified_blocks.certificate_hash().to_string();
    let transaction_certificate_hash = verified_txs.certificate_hash().to_string();
    let block_tip = verified_blocks.latest_certified_block_number();
    let transaction_tip = verified_txs.latest_certified_block_number();
    let block_depth = block_tip.0.saturating_sub(block.block_number.0);
    let transaction_depth = transaction_tip.0.saturating_sub(tx.block_number.0);
    if block_depth < CARDANO_K || transaction_depth < CARDANO_K {
        eprintln!("depth block={block_depth} transaction={transaction_depth} is under k={CARDANO_K}");
        return ExitCode::from(1);
    }
    let depth = block_depth.min(transaction_depth);
    let latest = if block_tip.0 <= transaction_tip.0 { block_tip } else { transaction_tip };

    let journal_bytes = journal(&bound, &case.block);
    let body = serde_json::json!({
        "network": "preprod",
        "aggregator": AGGREGATOR,
        "genesis_verification_key": GENESIS_VKEY,
        "certificate_hash": block_certificate_hash,
        "block_certificate_hash": block_certificate_hash,
        "transaction_certificate_hash": transaction_certificate_hash,
        "same_certificate": block_certificate_hash == transaction_certificate_hash,
        "block_merkle_root": verified_blocks.certified_merkle_root(),
        "transaction_merkle_root": verified_txs.certified_merkle_root(),
        "recover_tx": case.recover,
        "block_hash": case.block,
        "block_number": block.block_number,
        "slot_number": block.slot_number,
        "latest_certified_block": latest,
        "latest_block_certified": block_tip,
        "latest_transaction_certified": transaction_tip,
        "cardano_k": CARDANO_K,
        "depth": depth,
        "midnightBound": bound_hex,
        "keelDigest": case.keel,
        "journal": hex::encode(journal_bytes),
        "verified": true,
        "statement": "Each Mithril certificate chain, back to the release-preprod genesis key, accepted a Merkle proof. The shallower certified tip is at least k blocks after the recovery. The two proofs may be on different certificates.",
        "not": [
            "a Praos VRF check in this process",
            "a KES check in this process",
            "header CBOR parsing",
            "a Compact verification of the Mithril certificate",
            "a bridge spend",
            "mainnet"
        ]
    });
    let text = serde_json::to_string_pretty(&body).expect("json") + "\n";
    if let Some(path) = out_path {
        fs::write(&path, &text).expect("write evidence");
    }
    println!("{text}");
    ExitCode::SUCCESS
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn published_bound_matches_the_preview_attest() {
        let case = published();
        let bound = hex::encode(midnight_bound(&case.firewall, &case.keel));
        assert_eq!(bound, "08a36527c0e57804c42e126e2a9bffddb0379e0058898277e8bf3bd99d400fe4");
        let journal = hex::encode(journal(&hex::decode(&bound).unwrap().try_into().unwrap(), &case.block));
        assert_eq!(journal, "f503313edda9a1a55261a4e9df78b859fc2be4c3643ed6a78b731d0c6bd4000e");
    }

    #[test]
    fn case_file_refuses_a_lower_k() {
        let path = std::env::temp_dir().join("qvitrn-case-low-k.json");
        fs::write(
            &path,
            r#"{"network":"preprod","firewall":"aa","keelDigest":"1111111111111111111111111111111111111111111111111111111111111111","blockHash":"2222222222222222222222222222222222222222222222222222222222222222","recoverTx":"3333333333333333333333333333333333333333333333333333333333333333","recoverHeight":1,"cardanoK":1}"#,
        )
        .unwrap();
        let error = load_case(path.to_str().unwrap()).unwrap_err();
        assert!(error.contains("under"));
    }
}
