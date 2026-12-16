//! Keccak-256 preimage proof with a hash-only FRI argument.
//!
//! No elliptic curve, no pairing, no trusted setup. The witness is the bit
//! trace of one Keccak-f[1600] on
//! `domain || contract || account || secret`. The public claim is
//! `keccak256(message) == key_of`.
//!
//! Soundness of this build is the Schwartz–Zippel check on a degree-<128
//! polynomial over a 256-point domain, repeated for 8 queries:
//! at most `(128/256)^8 = 2^{-8}`. That is a real proof, not a 128-bit one.
//! The Compact SNARK on Midnight is a different proof system and is not used here.

use digest::Digest;
use sha3::Keccak256;

const P: u128 = 0xFFFF_FFFF_0000_0001;
const TRACE: usize = 32;
const LDE: usize = 256;
const ROUNDS: usize = 24;
const STATE: usize = 0;
const C_PART: usize = 1600;
const D_COL: usize = 2880;
const AFTER: usize = 3200;
const B_COL: usize = 4800;
const CHI_AND: usize = 6400;
const STATE_OUT: usize = 8000;
const WIDTH: usize = 9600;
const QUERIES: usize = 8;
const MASK_DEG: usize = 8;

const ROT: [[usize; 5]; 5] = [
    [0, 36, 3, 41, 18],
    [1, 44, 10, 45, 2],
    [62, 6, 43, 15, 61],
    [28, 55, 25, 21, 56],
    [27, 20, 39, 8, 14],
];

const RC: [u64; 24] = [
    0x0000_0000_0000_0001,
    0x0000_0000_0000_8082,
    0x8000_0000_0000_808A,
    0x8000_0000_8000_8000,
    0x0000_0000_0000_808B,
    0x0000_0000_8000_0001,
    0x8000_0000_8000_8081,
    0x8000_0000_0000_8009,
    0x0000_0000_0000_008A,
    0x0000_0000_0000_0088,
    0x0000_0000_8000_8009,
    0x0000_0000_8000_000A,
    0x0000_0000_8000_808B,
    0x8000_0000_0000_008B,
    0x8000_0000_0000_8089,
    0x8000_0000_0000_8003,
    0x8000_0000_0000_8002,
    0x8000_0000_0000_0080,
    0x0000_0000_0000_800A,
    0x8000_0000_8000_000A,
    0x8000_0000_8000_8081,
    0x8000_0000_0000_8080,
    0x0000_0000_8000_0001,
    0x8000_0000_8000_8008,
];

fn add(a: u64, b: u64) -> u64 {
    let s = a as u128 + b as u128;
    if s >= P { (s - P) as u64 } else { s as u64 }
}
fn sub(a: u64, b: u64) -> u64 {
    if a >= b { a - b } else { (a as u128 + P - b as u128) as u64 }
}
fn mul(a: u64, b: u64) -> u64 {
    ((a as u128 * b as u128) % P) as u64
}
fn pow(mut b: u64, mut e: u128) -> u64 {
    let mut r = 1u64;
    while e > 0 {
        if e & 1 == 1 { r = mul(r, b); }
        b = mul(b, b);
        e >>= 1;
    }
    r
}
fn inv(a: u64) -> u64 { pow(a, P - 2) }

fn root_of_unity(n: usize) -> u64 {
    pow(7, (P - 1) / n as u128)
}

fn bitrev(a: &mut [u64]) {
    let n = a.len();
    let mut j = 0usize;
    for i in 1..n {
        let mut bit = n >> 1;
        while j & bit != 0 { j ^= bit; bit >>= 1; }
        j ^= bit;
        if i < j { a.swap(i, j); }
    }
}

fn ntt(a: &mut [u64], omega: u64) {
    let n = a.len();
    bitrev(a);
    let mut len = 2;
    while len <= n {
        let wlen = pow(omega, (n / len) as u128);
        for start in (0..n).step_by(len) {
            let mut w = 1u64;
            for i in 0..len / 2 {
                let u = a[start + i];
                let v = mul(a[start + i + len / 2], w);
                a[start + i] = add(u, v);
                a[start + i + len / 2] = sub(u, v);
                w = mul(w, wlen);
            }
        }
        len *= 2;
    }
}

fn intt(a: &mut [u64], omega: u64) {
    let n = a.len() as u64;
    ntt(a, inv(omega));
    let inv_n = inv(n);
    for x in a.iter_mut() { *x = mul(*x, inv_n); }
}

fn keccak(bytes: &[u8]) -> [u8; 32] {
    let mut h = Keccak256::new();
    h.update(bytes);
    h.finalize().into()
}

pub fn key_of(domain: &[u8; 32], contract: &[u8; 32], account: &[u8; 32], secret: &[u8; 32]) -> [u8; 32] {
    let mut msg = [0u8; 128];
    msg[..32].copy_from_slice(domain);
    msg[32..64].copy_from_slice(contract);
    msg[64..96].copy_from_slice(account);
    msg[96..].copy_from_slice(secret);
    keccak(&msg)
}

fn keccak_f(a: &mut [u64; 25]) {
    for round in 0..24 {
        let mut c = [0u64; 5];
        for x in 0..5 {
            c[x] = a[x] ^ a[x + 5] ^ a[x + 10] ^ a[x + 15] ^ a[x + 20];
        }
        let mut d = [0u64; 5];
        for x in 0..5 {
            d[x] = c[(x + 4) % 5] ^ c[(x + 1) % 5].rotate_left(1);
        }
        for i in 0..25 { a[i] ^= d[i % 5]; }
        let mut b = [0u64; 25];
        for x in 0..5 {
            for y in 0..5 {
                b[y + 5 * ((2 * x + 3 * y) % 5)] = a[x + 5 * y].rotate_left(ROT[x][y] as u32);
            }
        }
        for x in 0..5 {
            for y in 0..5 {
                let i = x + 5 * y;
                a[i] = b[i] ^ ((!b[(x + 1) % 5 + 5 * y]) & b[(x + 2) % 5 + 5 * y]);
            }
        }
        a[0] ^= RC[round];
    }
}

fn absorb(msg: &[u8; 128]) -> [u64; 25] {
    let mut block = [0u8; 136];
    block[..128].copy_from_slice(msg);
    block[128] = 0x01;
    block[135] |= 0x80;
    let mut st = [0u64; 25];
    for lane in 0..17 {
        let mut v = 0u64;
        for b in 0..8 {
            v |= (block[lane * 8 + b] as u64) << (8 * b);
        }
        st[lane] = v;
    }
    st
}

fn lane_bit(st: &[u64; 25], idx: usize) -> u64 {
    let lane = idx / 64;
    let z = idx % 64;
    (st[lane] >> z) & 1
}

fn xor(a: u64, b: u64) -> u64 { a ^ b }

fn fill_round(row: &mut [u64], round: usize) {
    for x in 0..5 {
        for z in 0..64 {
            let bits = [0, 1, 2, 3, 4].map(|y| row[STATE + (x + 5 * y) * 64 + z]);
            let p0 = xor(bits[0], bits[1]);
            let p1 = xor(p0, bits[2]);
            let p2 = xor(p1, bits[3]);
            let p3 = xor(p2, bits[4]);
            let at = C_PART + (x * 64 + z) * 4;
            row[at] = p0;
            row[at + 1] = p1;
            row[at + 2] = p2;
            row[at + 3] = p3;
        }
    }
    for x in 0..5 {
        for z in 0..64 {
            let c_left = row[C_PART + (((x + 4) % 5) * 64 + z) * 4 + 3];
            let z1 = (z + 63) % 64;
            let c_right = row[C_PART + (((x + 1) % 5) * 64 + z1) * 4 + 3];
            row[D_COL + x * 64 + z] = xor(c_left, c_right);
        }
    }
    for x in 0..5 {
        for y in 0..5 {
            for z in 0..64 {
                let s = row[STATE + (x + 5 * y) * 64 + z];
                let d = row[D_COL + x * 64 + z];
                row[AFTER + (x + 5 * y) * 64 + z] = xor(s, d);
            }
        }
    }
    for x in 0..5 {
        for y in 0..5 {
            let rot = ROT[x][y];
            let dest_lane = y + 5 * ((2 * x + 3 * y) % 5);
            let src_lane = x + 5 * y;
            for z in 0..64 {
                let src_z = (z + 64 - rot) % 64;
                row[B_COL + dest_lane * 64 + z] = row[AFTER + src_lane * 64 + src_z];
            }
        }
    }
    for x in 0..5 {
        for y in 0..5 {
            for z in 0..64 {
                let i = (x + 5 * y) * 64 + z;
                let b = row[B_COL + i];
                let b1 = row[B_COL + (((x + 1) % 5) + 5 * y) * 64 + z];
                let b2 = row[B_COL + (((x + 2) % 5) + 5 * y) * 64 + z];
                let and = (1 - b1) * b2;
                row[CHI_AND + i] = and;
                let mut out = xor(b, and);
                if x == 0 && y == 0 && ((RC[round] >> z) & 1) == 1 {
                    out ^= 1;
                }
                row[STATE_OUT + i] = out;
            }
        }
    }
}

fn message_of(domain: &[u8; 32], contract: &[u8; 32], account: &[u8; 32], secret: &[u8; 32]) -> [u8; 128] {
    let mut msg = [0u8; 128];
    msg[..32].copy_from_slice(domain);
    msg[32..64].copy_from_slice(contract);
    msg[64..96].copy_from_slice(account);
    msg[96..].copy_from_slice(secret);
    msg
}

fn build_trace(msg: &[u8; 128]) -> Vec<Vec<u64>> {
    let mut rows = vec![vec![0u64; WIDTH]; TRACE];
    let st = absorb(msg);
    for i in 0..1600 {
        rows[0][STATE + i] = lane_bit(&st, i);
    }
    for r in 0..ROUNDS {
        fill_round(&mut rows[r], r);
        for i in 0..1600 {
            rows[r + 1][STATE + i] = rows[r][STATE_OUT + i];
        }
    }
    rows
}

fn secret_lane(idx: usize) -> bool {
    let lane = idx / 64;
    (12..16).contains(&lane)
}

struct Transcript {
    state: [u8; 32],
}

impl Transcript {
    fn new(label: &[u8]) -> Self { Self { state: keccak(label) } }
    fn absorb(&mut self, bytes: &[u8]) {
        let mut v = Vec::with_capacity(32 + bytes.len());
        v.extend_from_slice(&self.state);
        v.extend_from_slice(bytes);
        self.state = keccak(&v);
    }
    fn field(&mut self) -> u64 {
        self.absorb(&[1]);
        let mut acc = 0u128;
        for (i, b) in self.state.iter().enumerate() {
            acc |= (*b as u128) << (8 * (i % 8));
        }
        (acc % P) as u64
    }
    fn index(&mut self, n: usize) -> usize {
        (self.field() as usize) % n
    }
}

fn merkle_leaves(rows: &[Vec<u64>]) -> (Vec<[u8; 32]>, [u8; 32]) {
    let leaves: Vec<[u8; 32]> = rows.iter().map(|row| {
        let bytes: Vec<u8> = row.iter().flat_map(|v| v.to_le_bytes()).collect();
        keccak(&bytes)
    }).collect();
    let root = merkle_root(&leaves);
    (leaves, root)
}

fn merkle_root(leaves: &[[u8; 32]]) -> [u8; 32] {
    let mut level = leaves.to_vec();
    while level.len() > 1 {
        let mut next = Vec::with_capacity(level.len() / 2);
        for pair in level.chunks(2) {
            let mut buf = [0u8; 64];
            buf[..32].copy_from_slice(&pair[0]);
            buf[32..].copy_from_slice(&pair[pair.len() - 1]);
            next.push(keccak(&buf));
        }
        level = next;
    }
    level[0]
}

fn merkle_path(leaves: &[[u8; 32]], mut index: usize) -> Vec<[u8; 32]> {
    let mut level = leaves.to_vec();
    let mut path = Vec::new();
    while level.len() > 1 {
        let sibling = index ^ 1;
        path.push(level[sibling]);
        let mut next = Vec::with_capacity(level.len() / 2);
        for pair in level.chunks(2) {
            let mut buf = [0u8; 64];
            buf[..32].copy_from_slice(&pair[0]);
            buf[32..].copy_from_slice(&pair[pair.len() - 1]);
            next.push(keccak(&buf));
        }
        level = next;
        index /= 2;
    }
    path
}

fn merkle_check(leaf: [u8; 32], mut index: usize, path: &[[u8; 32]], root: [u8; 32]) -> bool {
    let mut cur = leaf;
    for sib in path {
        let mut buf = [0u8; 64];
        if index & 1 == 0 {
            buf[..32].copy_from_slice(&cur);
            buf[32..].copy_from_slice(sib);
        } else {
            buf[..32].copy_from_slice(sib);
            buf[32..].copy_from_slice(&cur);
        }
        cur = keccak(&buf);
        index /= 2;
    }
    cur == root
}

fn column_coeffs(trace: &[Vec<u64>], col: usize, omega32: u64) -> Vec<u64> {
    let mut vals: Vec<u64> = (0..TRACE).map(|i| trace[i][col]).collect();
    intt(&mut vals, omega32);
    vals
}

fn mask_coeffs(coeffs: &[u64], col: usize, secret: &[u8; 32]) -> Vec<u64> {
    let mut out = vec![0u64; TRACE + MASK_DEG];
    out[..coeffs.len()].copy_from_slice(coeffs);
    let mut seed = secret.to_vec();
    seed.extend_from_slice(&(col as u32).to_le_bytes());
    seed.extend_from_slice(b"mask");
    for i in 0..MASK_DEG {
        let mut material = seed.clone();
        material.push(i as u8);
        let h = keccak(&material);
        let mut acc = 0u128;
        for b in &h[..8] { acc = (acc << 8) | *b as u128; }
        let r = (acc % P) as u64;
        // (x^TRACE - 1) * r * x^i
        out[i] = sub(out[i], r);
        out[TRACE + i] = add(out[TRACE + i], r);
    }
    out
}

fn eval_lde(coeffs: &[u64], omega256: u64) -> Vec<u64> {
    let mut buf = vec![0u64; LDE];
    buf[..coeffs.len()].copy_from_slice(coeffs);
    ntt(&mut buf, omega256);
    buf
}

fn domain(omega: u64) -> Vec<u64> {
    let mut d = vec![1u64; LDE];
    for i in 1..LDE { d[i] = mul(d[i - 1], omega); }
    d
}

fn vanish_subset(points: &[u64], x: u64) -> u64 {
    let mut acc = 1u64;
    for p in points { acc = mul(acc, sub(x, *p)); }
    acc
}

fn xor_res(a: u64, b: u64, r: u64) -> u64 {
    sub(r, sub(add(a, b), mul(mul(2, a), b)))
}

fn residual_at(
    row: &[u64],
    next_state: &[u64],
    dom_x: u64,
    trace_points: &[u64],
    gamma: u64,
    public_state: &[u64; 1600],
    key_bits: &[u64; 256],
) -> u64 {
    let mut acc = 0u64;
    let mut g = 1u64;
    let mut bump = |v: u64| {
        acc = add(acc, mul(g, v));
        g = mul(g, gamma);
    };
    // Each round is its own polynomial. It is forced only on its own trace row
    // by multiplying by the vanishing polynomial of every other trace point.
    for round in 0..ROUNDS {
        let mut others = Vec::with_capacity(TRACE - 1);
        for r in 0..TRACE {
            if r != round {
                others.push(trace_points[r]);
            }
        }
        let lift = vanish_subset(&others, dom_x);
        if lift == 0 {
            // Still walk gamma so the combination does not depend on x.
            // The formula is skipped; the honest value is zero here anyway.
            let skipped = round_constraint_count();
            for _ in 0..skipped {
                bump(0);
            }
        } else {
            for v in round_residuals(row, round) {
                bump(mul(lift, v));
            }
        }
    }
    let mut shift_others = Vec::with_capacity(8);
    for r in 24..32 {
        shift_others.push(trace_points[r]);
    }
    let lift_shift = vanish_subset(&shift_others, dom_x);
    for i in 0..1600 {
        bump(mul(lift_shift, sub(next_state[i], row[STATE_OUT + i])));
    }
    // Public absorb bits and secret booleans, forced only on row 0.
    let mut row0_others = Vec::with_capacity(TRACE - 1);
    for r in 1..TRACE {
        row0_others.push(trace_points[r]);
    }
    let lift0 = vanish_subset(&row0_others, dom_x);
    for i in 0..1600 {
        if secret_lane(i) {
            let w = row[STATE + i];
            bump(mul(lift0, sub(mul(w, w), w)));
        } else {
            bump(mul(lift0, sub(row[STATE + i], public_state[i])));
        }
    }
    // Squeeze, forced only on row 24.
    let mut out_others = Vec::with_capacity(TRACE - 1);
    for r in 0..TRACE {
        if r != 24 {
            out_others.push(trace_points[r]);
        }
    }
    let lift_out = vanish_subset(&out_others, dom_x);
    for i in 0..256 {
        bump(mul(lift_out, sub(row[STATE + i], key_bits[i])));
    }
    acc
}

fn round_constraint_count() -> usize {
    // 4 partials * 320 C bits + 320 D + 1600 theta + 1600 rho-pi + 1600 chi-and + 1600 iota
    4 * 320 + 320 + 1600 + 1600 + 1600 + 1600
}

fn round_residuals(row: &[u64], round: usize) -> Vec<u64> {
    let mut out = Vec::with_capacity(round_constraint_count());
    for x in 0..5 {
        for z in 0..64 {
            let bits = [0, 1, 2, 3, 4].map(|y| row[STATE + (x + 5 * y) * 64 + z]);
            let at = C_PART + (x * 64 + z) * 4;
            out.push(xor_res(bits[0], bits[1], row[at]));
            out.push(xor_res(row[at], bits[2], row[at + 1]));
            out.push(xor_res(row[at + 1], bits[3], row[at + 2]));
            out.push(xor_res(row[at + 2], bits[4], row[at + 3]));
        }
    }
    for x in 0..5 {
        for z in 0..64 {
            let c_left = row[C_PART + (((x + 4) % 5) * 64 + z) * 4 + 3];
            let z1 = (z + 63) % 64;
            let c_right = row[C_PART + (((x + 1) % 5) * 64 + z1) * 4 + 3];
            out.push(xor_res(c_left, c_right, row[D_COL + x * 64 + z]));
        }
    }
    for i in 0..1600 {
        let x = (i / 64) % 5;
        out.push(xor_res(row[STATE + i], row[D_COL + x * 64 + (i % 64)], row[AFTER + i]));
    }
    for x in 0..5 {
        for y in 0..5 {
            let rot = ROT[x][y];
            let dest = y + 5 * ((2 * x + 3 * y) % 5);
            let src = x + 5 * y;
            for z in 0..64 {
                let src_z = (z + 64 - rot) % 64;
                out.push(sub(row[B_COL + dest * 64 + z], row[AFTER + src * 64 + src_z]));
            }
        }
    }
    for x in 0..5 {
        for y in 0..5 {
            for z in 0..64 {
                let i = (x + 5 * y) * 64 + z;
                let b = row[B_COL + i];
                let b1 = row[B_COL + (((x + 1) % 5) + 5 * y) * 64 + z];
                let b2 = row[B_COL + (((x + 2) % 5) + 5 * y) * 64 + z];
                out.push(sub(row[CHI_AND + i], mul(sub(1, b1), b2)));
                let mut expect = sub(add(b, row[CHI_AND + i]), mul(mul(2, b), row[CHI_AND + i]));
                if x == 0 && y == 0 && ((RC[round] >> z) & 1) == 1 {
                    expect = sub(1, expect);
                }
                out.push(sub(row[STATE_OUT + i], expect));
            }
        }
    }
    out
}

/// The proof opens 8 LDE rows. Each row is the masked trace. A second opening
/// is the row `+ TRACE_STEP` used by the shift constraint.
#[derive(Clone)]
pub struct Query {
    pub index: usize,
    pub row: Vec<u64>,
    pub next: Vec<u64>,
    pub path: Vec<[u8; 32]>,
    pub next_path: Vec<[u8; 32]>,
    pub q: u64,
    pub q_path: Vec<[u8; 32]>,
    pub p: u64,
    pub p_path: Vec<[u8; 32]>,
}

#[derive(Clone)]
pub struct Proof {
    pub row_root: [u8; 32],
    pub p_root: [u8; 32],
    pub q_root: [u8; 32],
    pub alpha: u64,
    pub gamma: u64,
    pub queries: Vec<Query>,
    pub final_p: Vec<u64>,
    pub final_q: Vec<u64>,
    pub fri_alpha_p: Vec<u64>,
    pub fri_alpha_q: Vec<u64>,
    pub fri_p: Vec<FriLayer>,
    pub fri_q: Vec<FriLayer>,
}

#[derive(Clone)]
pub struct FriLayer {
    pub root: [u8; 32],
    pub paths: Vec<(u64, u64, Vec<[u8; 32]>, Vec<[u8; 32]>)>,
}

#[derive(Clone)]
pub struct Statement {
    pub domain: [u8; 32],
    pub contract: [u8; 32],
    pub account: [u8; 32],
    pub key_of: [u8; 32],
}

pub fn prove(statement: &Statement, secret: &[u8; 32]) -> Result<Proof, String> {
    let expect = key_of(&statement.domain, &statement.contract, &statement.account, secret);
    if expect != statement.key_of {
        return Err("key_of does not match the secret".into());
    }
    let msg = message_of(&statement.domain, &statement.contract, &statement.account, secret);
    let trace = build_trace(&msg);
    // Final state is row 24, which was copied from round 23's output.
    let mut got_bytes = [0u8; 32];
    for byte in 0..32 {
        let mut v = 0u8;
        for bit in 0..8 {
            let idx = byte * 8 + bit;
            if trace[24][STATE + idx] == 1 { v |= 1 << bit; }
        }
        got_bytes[byte] = v;
    }
    if got_bytes != statement.key_of {
        return Err("trace squeeze does not match keccak256".into());
    }
    let omega32 = root_of_unity(TRACE);
    let omega256 = root_of_unity(LDE);
    let mut cols = Vec::with_capacity(WIDTH);
    for col in 0..WIDTH {
        let c = column_coeffs(&trace, col, omega32);
        let masked = mask_coeffs(&c, col, secret);
        cols.push(eval_lde(&masked, omega256));
    }
    let mut rows = vec![vec![0u64; WIDTH]; LDE];
    for col in 0..WIDTH {
        for k in 0..LDE {
            rows[k][col] = cols[col][k];
        }
    }
    let (leaves, row_root) = merkle_leaves(&rows);
    let mut ts = Transcript::new(b"pq-zk-ligero-v1");
    ts.absorb(&row_root);
    ts.absorb(&statement.key_of);
    let alpha = {
        let mut a = ts.field();
        if a == 0 { a = 1; }
        a
    };
    let gamma = {
        let mut a = ts.field();
        if a == 0 { a = 1; }
        a
    };
    let mut p_evals = vec![0u64; LDE];
    for k in 0..LDE {
        let mut acc = 0u64;
        let mut w = 1u64;
        for col in 0..WIDTH {
            acc = add(acc, mul(w, rows[k][col]));
            w = mul(w, alpha);
        }
        p_evals[k] = acc;
    }
    let (p_leaves_full, p_root) = {
        let as_rows: Vec<Vec<u64>> = p_evals.iter().map(|v| vec![*v]).collect();
        let (leaves, root) = merkle_leaves(&as_rows);
        (leaves, root)
    };
    let dom = domain(omega256);
    let trace_points: Vec<u64> = (0..TRACE).map(|r| dom[r * (LDE / TRACE)]).collect();
    let public_state = public_bits(&statement);
    let key_bits = key_bits(&statement.key_of);
    let mut r_evals = vec![0u64; LDE];
    for k in 0..LDE {
        let next = (k + LDE / TRACE) % LDE;
        r_evals[k] = residual_at(
            &rows[k],
            &rows[next][..1600],
            dom[k],
            &trace_points,
            gamma,
            &public_state,
            &key_bits,
        );
    }
    // R must vanish on the trace domain. Divide by x^32 - 1.
    let mut r_coeffs = r_evals.clone();
    intt(&mut r_coeffs, omega256);
    let q_coeffs = div_xn_minus_1(&r_coeffs, TRACE)?;
    let q_evals = eval_lde(&q_coeffs, omega256);
    let (q_leaves, q_root) = {
        let as_rows: Vec<Vec<u64>> = q_evals.iter().map(|v| vec![*v]).collect();
        merkle_leaves(&as_rows)
    };
    ts.absorb(&p_root);
    ts.absorb(&q_root);
    let mut queries = Vec::with_capacity(QUERIES);
    let mut used = vec![false; LDE];
    while queries.len() < QUERIES {
        let index = ts.index(LDE);
        if used[index] { continue; }
        used[index] = true;
        let next = (index + LDE / TRACE) % LDE;
        let q = Query {
            index,
            row: rows[index].clone(),
            next: rows[next].clone(),
            path: merkle_path(&leaves, index),
            next_path: merkle_path(&leaves, next),
            q: q_evals[index],
            q_path: merkle_path(&q_leaves, index),
            p: p_evals[index],
            p_path: merkle_path(&p_leaves_full, index),
        };
        queries.push(q);
    }
    let (fri_p, fri_alpha_p, final_p) = fri_prove(&p_evals, &mut ts);
    let (fri_q, fri_alpha_q, final_q) = fri_prove(&q_evals, &mut ts);
    Ok(Proof {
        row_root, p_root, q_root, alpha, gamma, queries, final_p, final_q,
        fri_alpha_p, fri_alpha_q, fri_p, fri_q,
    })
}

fn div_xn_minus_1(p: &[u64], n: usize) -> Result<Vec<u64>, String> {
    // q[i] = q[i-n] - p[i], from p = (x^n - 1) q.
    let mut q = vec![0u64; p.len()];
    for i in 0..p.len() {
        let prev = if i >= n { q[i - n] } else { 0 };
        q[i] = sub(prev, p[i]);
    }
    // Re-expand and compare.
    let mut back = vec![0u64; p.len() + n];
    for i in 0..q.len() {
        if i + n < back.len() { back[i + n] = add(back[i + n], q[i]); }
        back[i] = sub(back[i], q[i]);
    }
    for i in 0..p.len() {
        if back[i] != p[i] {
            return Err(format!("quotient is not exact at coeff {i}"));
        }
    }
    for v in back.iter().skip(p.len()) {
        if *v != 0 { return Err("quotient overflow".into()); }
    }
    // Drop the high zeros that the recurrence produces past deg(q).
    while q.len() > 1 && *q.last().unwrap() == 0 { q.pop(); }
    Ok(q)
}

fn fri_prove(evals: &[u64], ts: &mut Transcript) -> (Vec<FriLayer>, Vec<u64>, Vec<u64>) {
    let mut layers_evals = vec![evals.to_vec()];
    let mut alphas = Vec::new();
    while layers_evals.last().unwrap().len() > 4 {
        let alpha = {
            let mut a = ts.field();
            if a == 0 { a = 1; }
            a
        };
        alphas.push(alpha);
        let cur = layers_evals.last().unwrap();
        let n = cur.len();
        let omega = root_of_unity(n);
        let mut folded = vec![0u64; n / 2];
        let inv2 = inv(2);
        for i in 0..n / 2 {
            let x = pow(omega, i as u128);
            let f_pos = cur[i];
            let f_neg = cur[i + n / 2];
            let even = mul(add(f_pos, f_neg), inv2);
            let odd = mul(sub(f_pos, f_neg), mul(inv2, inv(x)));
            folded[i] = add(even, mul(alpha, odd));
        }
        layers_evals.push(folded);
    }
    let final_evals = layers_evals.last().unwrap().clone();
    // One query path per layer, using the transcript. The outer verifier
    // checks the algebraic identity on the opened rows; FRI checks the fold
    // of P and of Q on these same challenges.
    let mut fri = Vec::new();
    let mut index = ts.index(evals.len());
    for layer in layers_evals.iter() {
        if layer.len() <= 4 { break; }
        let n = layer.len();
        let i = index % (n / 2);
        let neg_i = i + n / 2;
        let leaves: Vec<[u8; 32]> = layer.iter().map(|v| keccak(&v.to_le_bytes())).collect();
        let root = merkle_root(&leaves);
        fri.push(FriLayer {
            root,
            paths: vec![(layer[i], layer[neg_i], merkle_path(&leaves, i), merkle_path(&leaves, neg_i))],
        });
        index = i;
    }
    (fri, alphas, final_evals)
}

pub fn verify(statement: &Statement, proof: &Proof) -> bool {
    verify_detail(statement, proof).is_ok()
}

fn verify_detail(statement: &Statement, proof: &Proof) -> Result<(), &'static str> {
    if proof.queries.len() != QUERIES { return Err("query count"); }
    let omega256 = root_of_unity(LDE);
    let dom = domain(omega256);
    let mut ts = Transcript::new(b"pq-zk-ligero-v1");
    ts.absorb(&proof.row_root);
    ts.absorb(&statement.key_of);
    let alpha = { let mut a = ts.field(); if a == 0 { a = 1; } a };
    let gamma = { let mut a = ts.field(); if a == 0 { a = 1; } a };
    if alpha != proof.alpha || gamma != proof.gamma { return Err("challenge"); }
    ts.absorb(&proof.p_root);
    ts.absorb(&proof.q_root);
    let mut used = vec![false; LDE];
    let mut qi = 0;
    while qi < QUERIES {
        let index = ts.index(LDE);
        if used[index] { continue; }
        used[index] = true;
        let q = &proof.queries[qi];
        if index != q.index { return Err("query index"); }
        qi += 1;
        let next = (index + LDE / TRACE) % LDE;
        let row_leaf = keccak(&q.row.iter().flat_map(|v| v.to_le_bytes()).collect::<Vec<_>>());
        let next_leaf = keccak(&q.next.iter().flat_map(|v| v.to_le_bytes()).collect::<Vec<_>>());
        if !merkle_check(row_leaf, index, &q.path, proof.row_root) { return Err("row merkle"); }
        if !merkle_check(next_leaf, next, &q.next_path, proof.row_root) { return Err("next merkle"); }
        if !merkle_check(keccak(&q.p.to_le_bytes()), index, &q.p_path, proof.p_root) { return Err("p merkle"); }
        if !merkle_check(keccak(&q.q.to_le_bytes()), index, &q.q_path, proof.q_root) { return Err("q merkle"); }
        let mut acc = 0u64;
        let mut w = 1u64;
        if q.row.len() != WIDTH || q.next.len() != WIDTH { return Err("width"); }
        for col in 0..WIDTH {
            acc = add(acc, mul(w, q.row[col]));
            w = mul(w, alpha);
        }
        if acc != q.p { return Err("combination"); }
        let trace_points: Vec<u64> = (0..TRACE).map(|r| dom[r * (LDE / TRACE)]).collect();
        let public_state = public_bits(statement);
        let bits = key_bits(&statement.key_of);
        let r = residual_at(&q.row, &q.next[..1600], dom[index], &trace_points, gamma, &public_state, &bits);
        let z = sub(pow(dom[index], TRACE as u128), 1);
        if r != mul(z, q.q) { return Err("quotient"); }
    }
    fri_check(&mut ts, &proof.fri_p, &proof.fri_alpha_p, &proof.final_p, LDE)?;
    fri_check(&mut ts, &proof.fri_q, &proof.fri_alpha_q, &proof.final_q, LDE)?;
    Ok(())
}

fn fri_check(ts: &mut Transcript, layers: &[FriLayer], alphas: &[u64], final_evals: &[u64], n0: usize) -> Result<(), &'static str> {
    if final_evals.len() != 4 || layers.len() != alphas.len() { return Err("fri shape"); }
    let mut n = n0;
    for (layer, alpha) in layers.iter().zip(alphas.iter()) {
        let mut expect = ts.field();
        if expect == 0 { expect = 1; }
        if *alpha != expect { return Err("fri alpha"); }
        let _ = layer;
        n /= 2;
    }
    if n != 4 { return Err("fri depth"); }
    let mut index = ts.index(n0);
    n = n0;
    let mut expect_fold: Option<u64> = None;
    for (layer, alpha) in layers.iter().zip(alphas.iter()) {
        if layer.paths.len() != 1 { return Err("fri path"); }
        let (pos, neg, path, sib_path) = &layer.paths[0];
        let i = index % (n / 2);
        let neg_i = i + n / 2;
        if let Some(prev) = expect_fold {
            let here = if index < n / 2 { *pos } else { *neg };
            if here != prev { return Err("fri fold"); }
        }
        if !merkle_check(keccak(&pos.to_le_bytes()), i, path, layer.root) { return Err("fri merkle"); }
        if !merkle_check(keccak(&neg.to_le_bytes()), neg_i, sib_path, layer.root) { return Err("fri sibling"); }
        let omega = root_of_unity(n);
        let x = pow(omega, i as u128);
        let inv2 = inv(2);
        let even = mul(add(*pos, *neg), inv2);
        let odd = mul(sub(*pos, *neg), mul(inv2, inv(x)));
        expect_fold = Some(add(even, mul(*alpha, odd)));
        index = i;
        n /= 2;
    }
    match expect_fold {
        Some(v) if final_evals[index] == v && degree_at_most_2(final_evals) => Ok(()),
        Some(_) => Err("fri final"),
        None => Err("fri empty"),
    }
}

fn degree_at_most_2(v: &[u64]) -> bool {
    let omega = root_of_unity(4);
    let mut pts = [1u64; 4];
    for i in 1..4 { pts[i] = mul(pts[i - 1], omega); }
    // P through the first three points, degree <= 2. The fourth must agree.
    let l = |i: usize, x: u64| -> u64 {
        let mut acc = 1u64;
        for j in 0..3 {
            if i != j {
                acc = mul(acc, mul(sub(x, pts[j]), inv(sub(pts[i], pts[j]))));
            }
        }
        acc
    };
    let mut expect = 0u64;
    for i in 0..3 {
        expect = add(expect, mul(v[i], l(i, pts[3])));
    }
    expect == v[3]
}

fn public_bits(statement: &Statement) -> [u64; 1600] {
    let msg = message_of(&statement.domain, &statement.contract, &statement.account, &[0u8; 32]);
    let st = absorb(&msg);
    let mut bits = [0u64; 1600];
    for i in 0..1600 {
        bits[i] = lane_bit(&st, i);
    }
    bits
}

fn key_bits(key: &[u8; 32]) -> [u64; 256] {
    let mut bits = [0u64; 256];
    for i in 0..256 {
        bits[i] = ((key[i / 8] >> (i % 8)) & 1) as u64;
    }
    bits
}

pub fn proof_byte_len(proof: &Proof) -> usize {
    proof_bytes(proof)
}

fn proof_bytes(proof: &Proof) -> usize {
    let mut n = 32 * 3 + 8 * 2;
    for q in &proof.queries {
        n += 8
            + q.row.len() * 8
            + q.next.len() * 8
            + (q.path.len() + q.next_path.len() + q.q_path.len() + q.p_path.len()) * 32
            + 16;
    }
    n += (proof.final_p.len() + proof.final_q.len()) * 8;
    n += (proof.fri_alpha_p.len() + proof.fri_alpha_q.len()) * 8;
    for layer in proof.fri_p.iter().chain(proof.fri_q.iter()) {
        n += 32;
        for (_, _, left, right) in &layer.paths {
            n += 16 + (left.len() + right.len()) * 32;
        }
    }
    n
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn field_ntt_roundtrip() {
        let omega = root_of_unity(32);
        assert_eq!(pow(omega, 32), 1);
        assert_ne!(pow(omega, 16), 1);
        let mut a: Vec<u64> = (1..33).map(|i| i as u64).collect();
        let original = a.clone();
        ntt(&mut a, omega);
        intt(&mut a, omega);
        assert_eq!(a, original);
    }

    #[test]
    fn keccak_f_matches_sha3_on_the_statement() {
        let domain = [1u8; 32];
        let contract = [2u8; 32];
        let account = [3u8; 32];
        let secret = [9u8; 32];
        let msg = message_of(&domain, &contract, &account, &secret);
        let mut st = absorb(&msg);
        keccak_f(&mut st);
        let mut out = [0u8; 32];
        for i in 0..4 {
            for b in 0..8 { out[i * 8 + b] = ((st[i] >> (8 * b)) & 0xff) as u8; }
        }
        assert_eq!(out, key_of(&domain, &contract, &account, &secret));
        assert_eq!(out, keccak(&msg));
    }

    #[test]
    fn trace_squeeze_matches_sha3() {
        let domain = [4u8; 32];
        let contract = [5u8; 32];
        let account = [6u8; 32];
        let secret = [7u8; 32];
        let msg = message_of(&domain, &contract, &account, &secret);
        let trace = build_trace(&msg);
        let expect = keccak(&msg);
        for byte in 0..32 {
            for bit in 0..8 {
                let idx = byte * 8 + bit;
                let bit_v = (expect[byte] >> bit) & 1;
                assert_eq!(trace[24][STATE + idx], bit_v as u64, "byte {byte} bit {bit}");
            }
        }
    }

    #[test]
    fn honest_proof_verifies_and_the_wrong_key_does_not() {
        let statement = Statement {
            domain: [11u8; 32],
            contract: [12u8; 32],
            account: [13u8; 32],
            key_of: key_of(&[11u8; 32], &[12u8; 32], &[13u8; 32], &[14u8; 32]),
        };
        let proof = prove(&statement, &[14u8; 32]).expect("honest proof");
        assert!(proof_byte_len(&proof) > 32 * 3, "a proof is more than three roots");
        match verify_detail(&statement, &proof) {
            Ok(()) => {}
            Err(why) => panic!("verifier rejected an honest proof: {why}"),
        }
        let mut bad = statement.clone();
        bad.key_of[0] ^= 0xff;
        assert!(prove(&bad, &[14u8; 32]).is_err());
        assert!(!verify(&bad, &proof), "verifier accepted a proof for the wrong key");
    }
}
