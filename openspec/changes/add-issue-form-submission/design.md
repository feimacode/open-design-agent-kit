## Decisions

**1. Credit by the issue's author.** The Action takes the GitHub id from the issue, so nobody can submit in someone else's name.

**2. The pull request is opened by the bot but credits the person** with a `Co-authored-by` line using their GitHub noreply address, so the commit counts on their GitHub profile.

**3. Unpack with the same guards as the kit's ZIP import:** no paths outside the folder, no links, size limits before unpacking.

**4. Only the issue's author or a maintainer can trigger a retry,** by editing the issue or commenting `/retry`.

## Risks

- **Spam issues.** → Issue forms need a signed-in account; a maintainer label is needed before the pull request is merged, as today.
- **Untrusted files in an Action.** → The Action runs the check with no secrets and read-only contents; a second job with write access only opens the pull request from the checked files.
