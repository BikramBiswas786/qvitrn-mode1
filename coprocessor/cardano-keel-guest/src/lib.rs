use blake2::Blake2b;
use digest::consts::U32;
use digest::Digest as BlakeDigest;
use sha3::{Digest as KeccakDigest, Keccak256};

type Blake2b256 = Blake2b<U32>;

pub fn blake2b_256(bytes: &[u8]) -> [u8; 32] {
    let mut hasher = Blake2b256::new();
    hasher.update(bytes);
    hasher.finalize().into()
}

pub fn midnight_bound(firewall: &[u8], digest: &[u8]) -> [u8; 32] {
    let mut vault = [0u8; 32];
    let n = firewall.len().min(32);
    vault[..n].copy_from_slice(&firewall[..n]);
    let mut hasher = Keccak256::new();
    hasher.update(vault);
    hasher.update(digest);
    hasher.finalize().into()
}

pub fn journal(body: &[u8], claimed: &[u8; 32], firewall: &[u8], digest: &[u8]) -> Result<[u8; 32], &'static str> {
    if blake2b_256(body) != *claimed {
        return Err("tx body hash mismatch");
    }
    Ok(midnight_bound(firewall, digest))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bind_matches_the_live_receipt() {
        let firewall = hex::decode("6a952eb45a1c2ed0fccabaf78b1cd9fbbf77f6c07c3cd2101eb3e201").unwrap();
        let digest = hex::decode("faaffac2408b90269b4b997cbaefc5e255271aa2a376858d9242cc0c318f260f").unwrap();
        let bound = midnight_bound(&firewall, &digest);
        assert_eq!(
            hex::encode(bound),
            "08a36527c0e57804c42e126e2a9bffddb0379e0058898277e8bf3bd99d400fe4"
        );
    }
}
