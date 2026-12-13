# Q-VITRN test-value check (Python 3.9+). Needs: pip install pycryptodome (inside a venv)
# Change the test values below to try your own. Use test values only.
import hashlib
from Crypto.Hash import keccak

# ---- test values (published dummy values; change them to try your own) ----
CONTRACT_HEX = "11" * 32   # test value: 32-byte contract id, as hex
ACCOUNT_NAME = "account-a" # test value: account name (UTF-8, at most 32 bytes)
ONE_TIME_HEX = "07" * 32   # test value: 32-byte one-time code, as hex
NEXT_KEY_HEX = "22" * 32   # test value: 32-byte next commitment, as hex
AMOUNT = 25                # test value: amount for the issue intent
# ----------------------------------------------------------------------------

def keccak256(b):
    h = keccak.new(digest_bits=256)
    h.update(b)
    return h.digest()

def pad(s):
    b = s.encode()
    return b + bytes(32 - len(b))

contract, account = bytes.fromhex(CONTRACT_HEX), pad(ACCOUNT_NAME)
one_time, next_key = bytes.fromhex(ONE_TIME_HEX), bytes.fromhex(NEXT_KEY_HEX)

# wordOf(n): Keccak-256 of n as 8 bytes, little-endian
word = keccak256(AMOUNT.to_bytes(8, "little"))

mode1_key_of = keccak256(pad("qvitrn-hybrid-key3") + contract + account + one_time)
mode2_key_of = hashlib.sha256(pad("qvitrn-rev-key3") + contract + account + one_time).digest()
zero = bytes(32)
intent = keccak256(pad("qvitrn-hybrid-3") + pad("midnight-preview") + contract + account + pad("qvitrn") + pad("fungible")
                   + pad("state-0") + zero + zero + pad("issue") + word + pad("nonce-0") + next_key)

print("Mode 1 keyOf (Keccak-256):", mode1_key_of.hex())
print("Mode 2 keyOf (SHA-256):   ", mode2_key_of.hex())
print("Mode 1 intent, issue %d:" % AMOUNT, intent.hex())
