# Community designs

Designs people share in the [gallery](https://feimacode.github.io/open-design-agent-kit/), for anyone to remix with credit. To add yours, read [Create for the gallery](../docs/guides/create-for-the-gallery.md#submit-a-design).

```
community/
├── levels.json                 featured, link-only and removed designs (maintainers only)
├── creators/<number>.json      one file per creator, named by the number of their GitHub account: their name and what their page shows
└── designs/<name>/
    ├── design.json             title, description, brief, licence and creator
    ├── index.html              the design
    ├── IMAGES.md               where every picture came from
    └── assets/                 pictures and fonts
```

Everything in `designs/` belongs to its creator and is shared under [Creative Commons Attribution 4.0](LICENSE), unless its `design.json` names another licence. The rest of this repository is under the [MIT licence](../LICENSE).

To try a design before you open a pull request:

```
npm ci
npm run check:community -- --only my-design
```

Maintainers: how to review, feature and remove designs is in [Community designs](../docs/guides/community-designs.md#for-maintainers).
