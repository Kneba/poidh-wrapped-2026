# How poidh Wrapped 2026 counts the numbers

Built for [poidh bounty #1592, "Build poidh Wrapped 2026"](https://poidh.xyz/base/bounty/1592).

## Sources

- `https://poidh.xyz/account/[address]/data` gives every bounty a wallet created or funded and every claim it submitted, across chains.
- `https://poidh.xyz/[chain]/bounty/[id]/data` gives the pot (`amount`, in wei) of each bounty the wallet won.
- ENS names: `https://api.ensideas.com/ens/resolve/[name]`. If that does not answer, the app computes the ENS namehash (Keccak-256, included in `app.js`) and reads the registry `0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e` and the name's resolver directly through a public Ethereum RPC (`ethereum-rpc.publicnode.com`, fallback `cloudflare-eth.com`). This matters because some names, for example `predaking.eth`, currently come back empty from the public resolver API.
- All requests are read-only `GET`/`eth_call` requests made from the visitor's browser. Both poidh endpoints send `access-control-allow-origin: *`.

## Filters

- Chains: Ethereum mainnet (1), Arbitrum (42161), Base (8453). Retired Degen Chain records are ignored.
- Currency: ETH bounties only.
- Time: `createdAt` in 2026 UTC, i.e. 1767225600 <= createdAt < 1798761600.

## Definitions

| Stat | Rule |
|---|---|
| Bounties created | 2026 bounties with `relationship.createdByProfile = true` |
| Bounties funded | 2026 bounties with `relationship.fundedByProfile = true` (created or contributed to) |
| ETH contributed | Sum of `relationship.contributionAmount` over funded 2026 bounties, excluding bounties later canceled (those contributions are refunded on poidh). Refunded amounts are shown as a note. |
| Claims submitted | 2026 claims by the wallet |
| Claims won | Those claims with `isAccepted = true` |
| ETH earned | Sum of the full pot (`amount`) of each bounty won, before poidh's fee |
| Busiest month | Month (UTC) with the most bounties touched + claims submitted |
| Longest winning streak | Most consecutive won claims, in submission order |
| Rankings | Compared with all 1,550 wallets that posted, funded or claimed on a 2026 bounty, from `data/poidh-2026.json` |

## Links

- Bounty: `https://poidh.xyz/[chain]/bounty/[id]`
- Claim: `https://poidh.xyz/[chain]/bounty/[bountyId]?claim=[claimId]`

## All of poidh snapshot

`data/poidh-2026.json` was built by reading every bounty JSON on Base (ids 1–1624), Ethereum (1–56) and Arbitrum (1–350), keeping bounties created in 2026. Snapshot totals: 865 bounties, 6,657 claims, 538 accepted claims, 16.05 ETH put up (not canceled), 14.22 ETH in completed bounty pots, 1,550 wallets. Each wallet's own wrap is always live data; only the global page and rankings use the snapshot.

## Spot checks (live data, 2026-12-21)

- `0x4123282c…6806` (bounty issuer, geesmike): 3 bounties created, 3 funded, 5 claims submitted, 1 won, 0.0073 ETH contributed, 0.00177 ETH earned.
- `predaking.eth` (`0x3fa92c59…42bb`): 1 bounty created, 1 funded (canceled, 0.0023 ETH refunded), 35 claims submitted, 3 won, 0.0407 ETH earned.
- `0x0000…dEaD`: no 2026 activity, shows the quiet-year screen.
