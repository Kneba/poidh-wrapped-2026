# poidh Wrapped 2026

**Live app:** https://kneba.github.io/poidh-wrapped-2026/  
**Source:** https://github.com/Kneba/poidh-wrapped-2026  
**Bounty:** [poidh bounty #1592 · Build poidh Wrapped 2026](https://poidh.xyz/base/bounty/1592)

A free, read-only year in review for any wallet or ENS name on [poidh](https://poidh.xyz). Built for [poidh bounty #1592 · Build poidh Wrapped 2026](https://poidh.xyz/base/bounty/1592).

Type a 0x address or an ENS name and get:

- Animated story slides: bounties posted, claims and wins, ETH in and earned, busiest month, highlight proof, 2026 persona.
- A dashboard with bounties created, bounties funded, claims submitted, claims won, ETH contributed and ETH earned, each bounty and claim linking to poidh.xyz.
- Month-by-month and per-chain breakdowns, longest winning streak, biggest win, and rankings against 1,550 active wallets.
- Downloadable share cards: X (1600×900), Farcaster (1200×800) and Story (1080×1920).
- All of poidh in 2026, and a side-by-side comparison of two wallets.
- A friendly quiet-year screen for wallets with no 2026 activity.

No sign-up, no wallet connection, nothing to sign, no funds moved.

## Run

It is a static site with no build step. Serve the folder:

```
python3 -m http.server 8080
```

Then open `http://localhost:8080/#/w?a=predaking.eth`.

Links: `#/w?a=<address or ENS>`, `#/compare?a=<wallet>&b=<wallet>`, `#/global`, `#/method`. `?addr=<wallet>` also works.

## Deploy

Hosted on GitHub Pages from the `main` branch of this repository. The public repository URL is set in `REPO_URL` at the top of `app.js`.

## Data

See [METHOD.md](METHOD.md).

## License

MIT. Fonts: Bricolage Grotesque, Inter and Space Mono (SIL Open Font License). The poidh logo belongs to poidh.
