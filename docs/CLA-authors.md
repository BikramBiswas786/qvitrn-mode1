# CLA authors

Commit author and committer emails from `git log --all --format='%ae %ce'` on every branch and tag of `BikramBiswas786/qvitrn-mode1` and `BikramBiswas786/qvitrn-prove-run`, fetched on 6 Dec 2026 (Asia/Calcutta). Each unique commit is counted once (`git log --all` does not double-count a commit that sits on more than one branch). Linkage is from the GitHub Commits API fields `author.login` and `committer.login` on every one of those commits (6 in `qvitrn-mode1`, 36 in `qvitrn-prove-run`).

An email is marked **linked** when every commit that uses it as author or committer has `author.login` or `committer.login` (as appropriate) equal to `BikramBiswas786`. It is **flagged** when any of those logins is missing or is a different account.

| Email | Author count | Committer count | Repos | GitHub login | Linked to BikramBiswas786? |
|---|---:|---:|---|---|---|
| `106413198+BikramBiswas786@users.noreply.github.com` | 12 | 11 | qvitrn-mode1 (6 author / 6 committer), qvitrn-prove-run (6 author / 5 committer) | `BikramBiswas786` | Yes |
| `biswasbikram786@gmail.com` | 16 | 16 | qvitrn-prove-run | `BikramBiswas786` | Yes |
| `bikram@qvitrn` | 14 | 14 | qvitrn-prove-run | none (`author.login` and `committer.login` are null on all 14 commits) | **Flagged: not linked** |
| `noreply@github.com` | 0 | 1 | qvitrn-prove-run | `web-flow` (GitHub's merge committer) | **Flagged: not linked** (merge commit `0c41d52da193afd33dd72c1846201d75951e0578`, the merge of prove-run #1; author of that commit is the noreply address above and is linked) |

The two flagged addresses:

- `bikram@qvitrn` is a real author and committer email on 14 commits in `qvitrn-prove-run`. GitHub does not attach those commits to the `BikramBiswas786` account. If a CLA or DCO requires account linkage, that address needs to be added to the account (or the commits rewritten later, which this repo's rules do not allow on published history).
- `noreply@github.com` / `web-flow` is GitHub's standard committer on a PR merge. It is not a human author.

Display names seen with those emails: `BikramBiswas786` and `Bikram Biswas` on the three author addresses; `GitHub` on `noreply@github.com`.

Classic ML-DSA-65 remains the default off-chain successor key in this repo. `provesHardware=false` and `qrng=false` are unchanged. This file is a CLA survey; it does not change commit history.

MIP #462 check (6 Dec 2026, by Grok Bot): all 43 commits on midnightntwrk/midnight-improvement-proposals#462 are authored and committed by BikramBiswas786 using the noreply address or biswasbikram786@gmail.com, both linked to the account, and license/cla shows SUCCESS. The unlinked bikram@qvitrn commits exist only in the private qvitrn-prove-run and never reach the MIP.
