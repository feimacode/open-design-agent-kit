## Context

`remixExample`, `markRemixed` and VS Code's remix each write `metadata.remixedFrom` and `sourceSkillId`. `injectBadge` adds one fixed piece of HTML; it is on for `site`, off for `standalone`, and a setting or argument can change that.

## Decisions

**1. `metadata.lineage`, oldest first.** Each entry: `id`, `title`, `creator` (`{ githubId, login }`, or absent for our own examples), `licence`, `url`. `remixedFrom` stays for older readers. Remixing copies the source's chain and adds the source. The chain is capped at 20: beyond that the first and the last 19 stay, so the original creator is never the one dropped.

**2. One function writes it.** The three remix paths call it, so they can't drift apart.

**3. The head carries the credit even with the badge off.** One `<meta name="feima:remixed-from">` per ancestor plus a plain comment with title, creator and licence. Turning off a visible badge is a style choice; removing credit isn't the same choice. This doesn't by itself make a badge-free page meet CC BY's terms, so for a community source the kit says that credit should appear somewhere a reader can find it.

**4. The badge names the nearest design only.** A whole chain won't fit on a phone. The design's page shows the rest.

**5. Text from community records is escaped** and cut at 60 characters in the badge. Links are built from the id and the gallery's address, never taken from the record.

**6. `?ref=share` on badge links** costs nothing now and lets phase 3 tell shares from other visits. It holds no information about the user.

**7. While the gallery isn't live** there is no page to link to, so the badge links to the repository, as today, with the new wording.

**8. A user can drop the chain** by saying the design is no longer based on the original. The kit can't judge that, so it doesn't argue. It does this only when asked.

**9. A community design is one with a named creator.** Designs synced from awesome-open-design (VS Code) have no verified creator, so they are credited by title and licence, without a caption line or a note.

**10. A new file made from the user's own remix is registered with `basedOn`.** The kit can't see that a file was copied; `adapt_feima_design_artifact` puts it in the arguments it hands the agent.

## Risks / Trade-offs

- **A longer badge is easier to dislike and turn off.** → Two short lines at phone width, and one setting as today.
- **Lineage can be faked in a submission.** → CI checks that parents exist, not that they are true. A missing credit is handled through the Report link.
- **Old remixes have only `remixedFrom`.** → Read as a chain of one, looked up in the catalogue.
