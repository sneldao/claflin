# Give someone a reason to open Claflin before they have an order

Product research brief | 4 December 2026 | Recommendation for a prototype, not a change to product canon.

## Decision

Test an **asset-first, broker-led** first visit against the current foyer. Show one familiar asset, one timely observation and one reversible thing to do. Keep the direct line for people who arrive with an instruction. Keep exact figures and provenance one tap away. Do not start by building a social network, removing the brokers or shortening every sentence.

The feedback from people who saw the film is a credible warning about preference. It is not a measured switch rate, nor do we know whether those people independently used both products. The strongest hypothesis is not "people dislike numbers." It is "the first screen gives me work before it gives me something I want."

## What the comparison actually supports

| Evidence | What to learn | What not to infer |
|---|---|---|
| On Fomo mobile, Home includes portfolio value, Weekly Top Trades and Watchlist. The separate Feed tab offers Global and Following. A trade opens into the position history and sometimes the trader's written reasoning. [1][2] | A visitor can recognize an asset or a person, get curious, then ask for depth. No need to arrive with a question formulated. | Fomo does not open straight into a feed of friends for everyone. Its web Discover screen is explicitly a dense, configurable table. [3] |
| Fomo reported more than 625,000 people had joined by June 2026. It also describes a unified balance, live trading and social identity. Its stock-token documentation describes location-dependent Robinhood Chain products; it does not establish equivalent access to Jesse's AAPLx. [4][5] | It is a credible competitor for attention. Someone may prefer the assets, friends or live capabilities rather than the copy. | Sign-ups are not retained users. Neither sign-ups nor volume identify the effect of interface design. |
| One featured US App Store reviewer wanted alerts for people they followed but felt the top-trader list conveyed "no real insight." Stocktwits separately distinguishes Following (people) from Watchlist (tickers). [6][7] | A relationship or a personally chosen asset can give a number meaning. We can deliver the latter even with no community. | A selected review is not representative, and a watchlist does not establish demand for notifications. |
| In an Ontario Securities Commission randomized study of about 1,900 investors, a summary plus full detail improved average comprehension from 4.1 to 4.4 answers out of seven. It was the only tested version to significantly beat the control. [8] | Show the useful summary first and keep the evidence. Deleting information was not the winning treatment. | A modest result on annual fee reports is evidence about comprehension, not crypto-app retention. |
| In a brokerage field experiment, knowing a peer wanted an asset and knowing the peer owned it both influenced decisions. Separately, an FCA experiment with over 9,000 consumers found that push notifications and prize incentives increased trading frequency; its leaderboard did not significantly increase the number of trades. [9][10] | Social context can be useful or exert pressure. Offer something worth watching without manufacturing urgency. | More trades do not mean better decisions, satisfaction or return visits. A UK experiment does not measure Fomo. |

## Where the app makes the visitor do the work

On 4 December I inspected the public foyer and Jesse Room signed out, in Chromium at 390 × 844. This was a phone-sized browser, not a native-device study. I requested a paper estimate; I did not connect a wallet, save a record or trade. Fomo's native comparison comes from its own mobile guides, not an authenticated native walkthrough.

- **Foyer:** The visible invitation was "Say or type your stock instruction," then "Hold to dictate," then another instruction to dictate or type. Hetty, Jesse and Tennie each offered talk/type choices. The first AAPLx tape button was around 1,330 CSS pixels down in that run. A visitor who already has an order can get on with it; a curious one is asked to choose a method and a broker before seeing the Apple story. The fix is not a better tutorial.
- **Jesse:** The room already has the beginnings of a good discovery surface: a short tape, recognizable names and a broker's one-line reading. On the review ticket, however, a real 100 USDC paper estimate displayed `0.286875495780503818316288 AAPLx` in the main sentence. The original instruction, editable fields, provenance and a multiplier also competed with the answer. In this case "about 0.287 AAPLx" conveys the decision; the exact decimal belongs on the receipt. Round display only, never calculations, minimums or signed amounts.
- **The problem is not principally the new CoinGecko panel.** In Room, "The two markets" was already collapsed. Removing the panel would leave both problems above. Preserve the independent check, freshness, attribution and honest unavailable states. Distinguish an unavailable *reference* from an unavailable *quote*.

Implementation seams: [foyer and live wire](../components/desk/HouseFoyer.tsx), [written-slip display](../lib/desk/written-slip.ts), [Jesse review and disclosure](../components/desk/JesseTicket.tsx). The existing [product principles](PRODUCT.md) already say the market is the protagonist and the user is not the switchboard operator. This is a different ordering of existing capabilities, not a different brand.

## The smallest version worth putting in someone's hand

1. **Arrive for a story.** Example after-close card: **Apple after hours** / "The exchange is closed. Apple's token is still trading on Solana." Primary: **Watch AAPLx**. Secondary: **Ask Jesse**. Keep direct voice/type entry reachable without repeating it per broker. This is example copy, conditional on session and fresh market evidence; if the reading is stale, say when it was last seen. No made-up activity or "trending" rank. A single well-chosen card beats a new feed tab full of empty states.
2. **Price a specific question.** On the card, **Try a paper quote** leads to a simple amount choice. Illustrative result from the observed ticket: **100 USDC → about 0.287 AAPLx** / **Paper estimate · Jupiter on Solana**. Show fee and current expiry where relevant; when expired, replace the primary action with **Refresh estimate**. Offer **How was this priced?** for the comparison and **Full receipt** for exact units, multiplier, slot and methodology. If CoinGecko data appears outside the drawer, show its attribution there too. A separate live review still identifies the actual token, venue, fees, slippage, expiry, eligibility and who signs. No one-tap real order. Fomo itself distinguishes its normal confirmation from its opt-in quick-trade panel. [11]
3. **Give the next visit a purpose.** For a voluntarily watched instrument, show **Since you last checked** with the old and new timestamped observations on the *same* basis. If there is no prior reading, no comparable reading or no meaningful change, say so. Start with one symbol and an on-device watch; no notification permission, scraped trades or friend graph needed. Give the broker a voice here: one useful sentence about what changed, not a biography.

For consumers, the front door promises something to discover. For partners and judges, a deep link to the same ticket can open the attributed evidence. For an experienced client who arrives with intent, the direct line should remain the fastest route. Don't force any of the three through the others' introduction.

## How to tell if this changes preference

- **Recruit for the decision.** Start with people who gave the feedback and people who actually use Fomo or another market app. Include both after-hours browsers and people who arrive knowing their order. Ask them to show their last real visit to their usual app: what brought them in, what they did without trading, why they came back. Keep stakeholder reactions separate from end-user behavior.
- **Compare like with like.** On phones, counterbalance the current flow and the prototype using the same market snapshot and paper capabilities. First prompt: "The exchange is closed. Find something you'd want to check tomorrow." Then: "What would 100 USDC get you on paper?" No walkthrough. Ask what the asset is, whether money moved and whether that price is guaranteed. Ask which version they'd actually open tomorrow and why; "neither" is a useful answer.
- **Measure behavior, not applause.** Track unassisted completion and time to the first useful observation, watch or quote; record wrong-token, mark-versus-quote and paper-versus-live mistakes. Then offer a week of access and see who voluntarily returns to the asset. Distinguish observed returns from declared preference. If people complete the simpler ticket faster but do not return, the copy improved; the adoption hypothesis did not.
- **Decision rule:** advance only if the curious cohort can find a reason to return more readily **without** worse comprehension or slowing the direct-intent path. With a small moderated sample, report counts and failure points, not an uplift percentage. Use a larger field test for retention. The existing [funnel](../lib/funnel/events.ts) distinguishes first visit, instruction, quote and filing; its per-tab IDs cannot establish individual seven-day retention. Use a consented panel or device-local return flag without logging wallets or instructions. The [documented historical baseline](UX.md) of one visit is not a current adoption measure.

## Sources

1. Fomo, [Navigating the app](https://help.fomo.family/en/articles/14430486-navigating-the-app).
2. Fomo, [Leveraging Fomo's social features](https://fomo.family/blog/guide/leveraging-fomos-social-features).
3. Fomo, [Discover on the web app](https://help.fomo.family/en/articles/18098507-discover-on-the-fomo-web-app).
4. Fomo, [Series B announcement](https://fomo.family/blog/news/fomo-series-b), 22 June 2026. Company-reported cumulative figures.
5. Fomo, [Tokenized stock tokens](https://help.fomo.family/en/articles/17832633-tokenized-stock-tokens).
6. Apple US App Store, [Fomo reviews](https://apps.apple.com/us/app/fomo-never-miss-out/id6741115427?see-all=reviews), "Good idea rough execution." Individual account, not a survey.
7. Stocktwits, [The home feed, explained](https://help.stocktwits.com/c/navigating-the-platform/navigating-the-platform/home-feed).
8. Ontario Securities Commission and Behavioural Insights Team, [Improving Fee Disclosure Through Behavioural Insights](https://www.osc.ca/sites/default/files/pdfs/irps/sn_20190819_11-787_improving-fee-disclosure-through-behavioural-insights.pdf), 2019.
9. Yale Insights, [Why Do Our Peers' Financial Decisions Affect Our Own?](https://insights.som.yale.edu/insights/why-do-peers-financial-decisions-affect-own), interview with Florian Ederer about the brokerage field experiment, 2014.
10. UK Financial Conduct Authority, [Digital engagement practices: a trading apps experiment](https://www.fca.org.uk/publication/research-notes/research-note-digital-engagement-practices-trading-apps-experiment.pdf), 2024.
11. Fomo, [Quick Trades: trading in one tap](https://help.fomo.family/en/articles/17831974-quick-trades-trading-in-one-tap).
