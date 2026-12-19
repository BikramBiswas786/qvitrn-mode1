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
const FIREWALL: &str = "6a952eb45a1c2ed0fccabaf78b1cd9fbbf77f6c07c3cd2101eb3e201";
const KEEL: &str = "faaffac2408b90269b4b997cbaefc5e255271aa2a376858d9242cc0c318f260f";
const BOUND: &str = "08a36527c0e57804c42e126e2a9bffddb0379e0058898277e8bf3bd99d400fe4";
const BLOCK: &str = "56414fd37866632c0256d92585fc0cb80cc0c405d164da43e05bbe97d4a14d4c";
const RECOVER: &str = "02b499a70d0cf236868052aab0477d49c4038c2f920fe10a698b7b94c64b4919";
const RECOVER_HEIGHT: u64 = 5_535_995;
const CARDANO_K: u64 = 2_160;

fn keccak(bytes: &[u8]) -> [u8; 32] {
    let mut hasher = Keccak256::new();
    hasher.update(bytes);
    hasher.finalize().into()
}

fn midnight_bound() -> [u8; 32] {
    let mut padded = FIREWALL.to_string();
    while padded.len() < 64 {
        padded.push('0');
    }
    let mut msg = hex::decode(&padded).expect("firewall hex");
    msg.extend(hex::decode(KEEL).expect("keel hex"));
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
    let bound = midnight_bound();
    let bound_hex = hex::encode(bound);
    if bound_hex != BOUND {
        eprintln!("midnightBound mismatch {bound_hex}");
        return ExitCode::from(1);
    }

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

    let block_proof = match client.cardano_block().get_proof(&[BLOCK]).await {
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

    let tx_proof = match client.cardano_transaction_v2().get_proof(&[RECOVER]).await {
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
        .find(|item| item.block_hash == BLOCK)
        .expect("certified block list");
    let tx = verified_txs
        .certified_transactions()
        .iter()
        .find(|item| item.transaction_hash == RECOVER)
        .expect("certified transaction list");
    if tx.block_hash != BLOCK || block.block_hash != BLOCK {
        eprintln!("certified hash is not the recovery block");
        return ExitCode::from(1);
    }
    if block.block_number != RECOVER_HEIGHT || tx.block_number != RECOVER_HEIGHT {
        eprintln!("certified height is not the recovery height");
        return ExitCode::from(1);
    }
    if verified_blocks.certificate_hash() != verified_txs.certificate_hash() {
        eprintln!("block proof and transaction proof are not on the same certificate");
        return ExitCode::from(1);
    }
    let latest = verified_blocks.latest_certified_block_number();
    if latest != verified_txs.latest_certified_block_number() {
        eprintln!("the two proofs do not share a certified tip");
        return ExitCode::from(1);
    }
    let depth = latest.0.saturating_sub(block.block_number.0);
    if depth < CARDANO_K {
        eprintln!("depth {depth} is under k={CARDANO_K}");
        return ExitCode::from(1);
    }

    let journal_bytes = journal(&bound, BLOCK);
    let body = serde_json::json!({
        "network": "preprod",
        "aggregator": AGGREGATOR,
        "genesis_verification_key": GENESIS_VKEY,
        "certificate_hash": verified_blocks.certificate_hash(),
        "block_merkle_root": verified_blocks.certified_merkle_root(),
        "transaction_merkle_root": verified_txs.certified_merkle_root(),
        "recover_tx": RECOVER,
        "block_hash": BLOCK,
        "block_number": block.block_number,
        "slot_number": block.slot_number,
        "latest_certified_block": latest,
        "cardano_k": CARDANO_K,
        "depth": depth,
        "midnightBound": bound_hex,
        "keelDigest": KEEL,
        "journal": hex::encode(journal_bytes),
        "verified": true,
        "statement": "Mithril certificate chain accepted a Merkle proof that this Preprod block and this recovery transaction are in the signed set, and the certified tip is at least k blocks later.",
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
    if let Some(path) = env::args().nth(1) {
        fs::write(&path, &text).expect("write evidence");
    }
    println!("{text}");
    ExitCode::SUCCESS
}
