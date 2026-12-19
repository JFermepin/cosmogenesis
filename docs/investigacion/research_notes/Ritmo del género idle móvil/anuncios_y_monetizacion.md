# Rewarded ads and honest monetization in mobile idle/incremental games

Scope note: search tools gave mostly vendor blogs and aggregator pages; several primary reports (Appodeal PDF, Kongregate post) could not be read. Numbers below are limited to what was actually seen. Opinion vs data is flagged.

## 1. Typical rewarded-ad boosts in idles (sizes, durations, cooldowns, caps)

### Takeaway
The dominant pattern is "watch ad = x2 income for a few hours" plus "x2 offline earnings on return", with stacking by repeated views. Sizes/durations vary a lot by game; confirmed numbers are few, and the AdVenture Capitalist "stacks to 24 h" claim is NOT confirmed.

### Cited Findings
- AdVenture Capitalist (mobile): tapping the TV icon and watching an ad doubles profits for 4 hours — [LevelWinner](https://www.levelwinner.com/?p=21824), [TV Tropes](https://tvtropes.org/pmwiki/pmwiki.php/VideoGame/AdventureCapitalist).
- AdVenture Capitalist daily limit: fandom wiki says max 5 views per day per planet — [Fandom wiki](https://adventure-capitalist.fandom.com/wiki/Opt-In_Boosts) (via search snippet; page itself returned 402 on fetch); an older guide says 4/day — [GameRevolution](https://www.gamerevolution.com/guides/67894-adventure-capitalist-iphone-cheats); one guide claims 12 ads/day for up to 24 h of x2 — [TouchTapPlay](https://www.touchtapplay.com/adventure-capitalist-cheats-tips-strategy-guide-to-make-a-ton-of-money/). Sources conflict; the 24 h claim is unconfirmed (likely other version/game).
- Idle Balls: one ad = x2 income for 4 h, extendable (x2 for 8 h after one extension) — [PocketGamer](https://www.pocketgamer.com/idle-balls/idle-balls-tips-and-tricks-how-to-play-to-maximize-your-idle-income/).
- Idle Castle: each ad = x2 income for 1 h in one region, stackable — [TouchTapPlay](https://www.touchtapplay.com/idle-castle-cheats-tips-strategy-guide-to-build-your-ultimate-castle/).
- Idle Restaurant Tycoon Empire: up to 12 consecutive ads, each adds 12 min of x2 (12 ads = 2 h); one ad doubles offline profit on return (gems triple it); random "influencer" ad offers every 2-3 min paying roughly 400-2,000 currency; one ad skips closed period; a 25-ad session in 35 min, players watch 20-40 ads/session; permanent "no more ads" IAP shown always (CAD 13.99) — [Gamerefinery](https://www.gamerefinery.com/masters-of-ad-placements-idle-restaurant-tycoon-empire/). This is an aggressive, ad-heavy design (contrast with honest model).
- Idle Police: an active ad doubler also applies to offline income — [Idle Police help](https://codigames.helpshift.com/hc/en/9-idle-police/faq/213-my-x2-ad-campaign-will-disappear-when-i-switch-between-precincts). Lumber Inc.: offer extends offline window from 2 h to 8 h — [Lumber Inc. help](https://appquantum.helpshift.com/hc/en/8-lumber-inc/faq/596-lucky-lumber-offer/).
- Melvor Idle free mobile: reviewers say watching an ad gives the premium-equivalent 100% offline efficiency vs 50% — [App Store listing](https://apps.apple.com/ca/app/id1518963622?l=en-ca) (reviewer claims, not developer-documented).
- Egg Inc: a guide says it gives items for watching ads, early-game edge; no exact sizes found — [CheatCC](https://cheatcc.com/articles/egg-inc-cheats-cheat-codes/). Drone taps give money or golden eggs (Wikipedia page does not tie it to ads) — [Wikipedia](https://Www.Wikipedia.org/wiki/Egg,_Inc.).
- CrazyGames idle guidance (platform docs, not tested data): offer x2/x3 on offline earnings (flagged as untested idea for genre); cap premium-currency ad rewards e.g. 5/day; free loot ads once every few hours; scale rewards to player's progress — [CrazyGames midcore idle](https://docs.crazygames.com/resources/monetizing-midcore-idle/). Deep dive: size rewards as a % of next upgrade cost or "a few minutes of play"; diminishing returns example 100/50/25 gems for 1st/2nd/3rd ad; revives once per session; test smaller rewards and keep them if view count doesn't drop — [CrazyGames deep dive](https://docs.crazygames.com/resources/rewarded-ads-deep-dive/).

### Inferences
- Reward-per-ad is typically small and bounded: ~1 ad = 1-4 h of x2 (about +1-4 h of income value), or 12 min per ad in the heavy design. A defensible indie design: 1 ad = x2 for 1-2 h, cap 4-5/day, stackable to a max (e.g. 4-6 h), applying offline too.
- Because boosts are expressed as multiplier x time, the engine should model them as a separate temporary multiplier (timestamp-based expiry, applied in offline calc) so the base pacing can be tuned without them.

### Gaps
- Egg Inc's exact video-gift/drone/boost numbers, Idle Miner Tycoon figures: not found.
- AdVenture Capitalist 24 h stacking cap: unconfirmed.

## 2. How designers balance with ads; frequency, opt-in, eCPM, revenue

### Takeaway
Balance the base game without ads; ads are an optional bounded accelerator. Typical engagement is 25-50% of users watching ~3-8 ads/day; eCPM for rewarded video is ~USD 16-20 in the US but 4-10x lower in LATAM/Asia. No source found quantifying "ads speed up X% of total time" — that is a design choice.

### Cited Findings
- Kongregate: 25-50% of users engage with ads, 3-8 ads/day; Realm Grinder 30-35% participation, Battlehand 25%, a roguelike launch 6.5% — [Kongregate blog](https://blog.kongregate.com/best-practices-in-game-ads) (figures via search summary; direct fetch 404).
- Kongregate: aim for at least 30% engagement with ~4 ads/day/player; 6-8 ads/viewer/day maximized return; better surfacing raised engagement to 17% — [Google Play Dev Medium](https://medium.com/googleplaydev/diversify-your-mobile-games-revenue-with-rewarded-ads-abaeca615040) and Kongregate blog (search summary).
- AppLovin ad-viewer rate (unique rewarded viewers / DAU): <15% poor, >30% strong — [AppLovin](https://applovin.com/?p=7802). AppSamurai: opt-in consistently <30% signals reward isn't landing — [AppSamurai](https://appsamurai.com/blog/rewarded-ads-in-mobile-games-strategy-data-and-best-practices/).
- CrazyGames platform averages (impressions per play, not per DAU): simulation 7.9 total/3.3 rewarded, adventure 9.8/4.5, strategy 21/14 — [CrazyGames](https://docs.crazygames.com/resources/monetizing-midcore-idle/).
- Unity: over 60% of players interested in rewarded placements vs ~3% paying IAP; payers and ad watchers overlap — [Unity](https://unity.com/blog/rewarded-ad-systems).
- Rewarded eCPM, US: Android USD 16.49, iOS USD 19.63 (Appodeal Q4 2024, as repeated by [Playio](https://blog.playio.co/rewarded-ad-benchmarks-2026) and [Appodeal](https://appodeal.com/the-mobile-ecpm-report-updated-q4-2024-view)); regional variation 4-10x; LATAM much lower, rewarded in NA can be worth 4-5x LATAM; TopOn H1 2025: Android rewarded and interstitial eCPM down 7%/11% YoY — [TopOn H1 2025](https://mores.toponad.com/reports/TopOn%20Global%20Mobile%20Games%20Monetization%20Report%20_%202025%20H1.pdf) (via search summary). Higher claims (~USD 27-30) exist in [Adnimation](https://www.adnimation.com/?p=14962) but conflict and are unreliable.
- Rewarded completion >95% (vendor claim) — [Playio](https://blog.playio.co/rewarded-ad-benchmarks-2026). Vendor-reported lifts (+4x purchase likelihood after rewarded engagement; ARPDAU +30-66%): treat as marketing.
- Kongregate: only completed views should pay out; give players the ability to close — [Kongregate API docs](https://docs.kongregate.com/docs/api-advertising).

### Inferences
- Realistic indie revenue (my arithmetic, not sourced): 1,000 DAU x 25% viewers x 4 views = 1,000 views/day; at USD 3-15 eCPM (mixed LATAM/US) = USD 3-15/day, about USD 90-450/month. 10,000 DAU would be 10x. Revenue per DAU ~USD 0.003-0.015 from ads. Ads are small for a small audience; do not design around them.
- If the game is balanced without ads, a cap of ~4-5 ads/day x ~2 h x2 = at most ~+8-10 h of income per day only if the player is present/offline; the effective speedup for a player who plays a few sessions is bounded around +10-30% of progress rate. This is a design target suggestion, no source gives a standard %.
- Kongregate/CrazyGames advice supports diminishing returns and smaller rewards to avoid undermining the store.

### Gaps
- Per-country rewarded eCPM table (Brazil, Mexico, Argentina): Appodeal PDF unreadable via fetch; only qualitative 4-10x spread found.
- Idle-specific impressions/DAU: only vendor claims (e.g. >11 videos per engaged session, unverified).
- The paywalled Felix Braberg idle ad benchmark not accessible.

## 3. Honest / no-pay-to-win models and community attitudes

### Takeaway
Optional, opt-in, non-gameplay-blocking monetization is accepted; intrusive/over-monetized models draw criticism. Direct r/incremental_games evidence was thin (mirror pages only); most claims come from reviews and aggregators.

### Cited Findings
- Antimatter Dimensions: free, optional reasonably priced purchases not required for progression; Steam "Very Positive" (3,296 EN reviews) — [GameBrain](https://gamebrain.co/game/antimatter-dimensions-1), [Steam](https://store.steampowered.com/app/1399720/Antimatter%20Dimensions). No direct subreddit thread rating its monetization found.
- Idle Research (r/incremental_games 2022): dev disclosed optional rewarded ads (mobile) and optional MTX; commenter called it fair and non-intrusive — [r/incremental_games mirror](https://pol1.lr.ggtyler.dev/r/incremental_games/comments/wg3hax/idle_research_has_been_released_on_all_platforms).
- 2021 dev post: prefers ads to a paywall; commenter says mobile games are the worst offenders for intrusive ads — [r/incremental_games mirror](https://cal1.lr.ggtyler.dev/r/incremental_games/comments/rst8fd/addressing_all_of_the_comments_at_once).
- Cell to Singularity: optional ads plus premium currency (Darwinium) to speed progress, paid "No Ads" options; Steam Very Positive (10,891 EN reviews) but complaints of "extreme over-usage of ads", cash-grab feel after updates (aggregator sentiment, NLP-generated) — [GameBrain](https://gamebrain.co/game/cell-to-singularity-evolution), [Wikipedia](https://Www.Wikipedia.org/wiki/Cell_to_Singularity), [Steam](https://store.steampowered.com/app/977400/Cell%20to%20Singularity).
- Melvor Idle: free base with premium upgrade as one-time purchase (~USD 9.99 US, CAD 12.99); reception mixed on mobile: praise, but complaints it paywalls "over half of the game", USD 15 "steep"; some purchase-validation bug reports — [App Store](https://apps.apple.com/ca/app/id1518963622?l=en-ca), [Steam forum](https://steamcommunity.com/app/1267910/discussions/0/6006138415314883155/?l=koreana). Reviews are individual opinion.
- CrazyGames: ads should not be so generous that no reason remains to buy in the store; time-boost ads convert very well — [CrazyGames](https://docs.crazygames.com/resources/monetizing-clicker/).

### Inferences
- Pattern that holds up: never block progress with ads; ads never required; no forced interstitials; don't gate core content behind the premium purchase (Melvor criticism); avoid frequent popups (Cell to Singularity criticism). This matches the project's approved "free + optional rewarded + one-time supporter pack".
- Not found: specific Kittens Game or Magic Research monetization evidence (Kittens Game is web, donation-based; unverified here), and no source on timegate dislike beyond general sentiment (opinion).

### Gaps
- Direct r/incremental_games threads on ad walls/forced interstitials/timegates: not retrievable.
- Magic Research and NGU Idle monetization details: not found.

## 4. Remove-ads / supporter packs

### Takeaway
Evidence is sparse and discouraging for standalone ad-removal conversion; pricing evidence limited to USD 1.99-13.99 examples. A supporter pack bundling permanent ad boosts is plausible but I found no conversion data.

### Cited Findings
- Breakout Ninja (first week, 650k+ downloads): USD 23,000 ad revenue vs USD 1,100 from a USD 1.99 ad-removal IAP = 0.08% conversion — [Game Developer](https://gamedeveloper.com/business/-i-breakout-ninja-i-dev-highlights-the-waning-appeal-of-ad-removal-iaps). Single anecdote, hyper-casual with interstitials.
- General IAP payer conversion 1-3% of DAU (Unity) / 2-5% — [Unity IAP guide](https://unity.com/resources/in-app-purchases-guide); freemium 1.5-2.5% — [GameDev.net](https://gamedev.net/tutorials/programming/general-and-gameplay-programming/standard-gameplay-and-iap-metrics-for-mobile-games-part-3-r3941).
- Idle Restaurant Tycoon: no-ads IAP CAD 13.99 always visible — [Gamerefinery](https://www.gamerefinery.com/masters-of-ad-placements-idle-restaurant-tycoon-empire/). Melvor premium ~USD 9.99 (see section 3).

### Inferences
- With rewarded-only ads (no interstitials), "remove ads" has little to remove; a supporter pack that gives permanent ad-boost effects (e.g. permanent smaller x boost and cosmetics) is better positioned as support. Realistic payer share is likely well under 1-3% of installs (inference).

### Gaps
- Remove-ads conversion/price benchmarks specific to idle games and bundles granting ad boosts: not found.

## 5. Technical/policy essentials

### Takeaway
react-native-google-mobile-ads works in Expo only via config plugin + development build (no Expo Go); consent must precede ad initialization; Families rules matter only if the app targets children.

### Cited Findings
- Library uses a config plugin in app.json and needs a new dev build (`eas build --profile development` or prebuild/run:android); rebuild after config changes — [Invertase docs](https://docs.page/invertase/react-native-google-mobile-ads) and Expo installation guidance (search summary). Latest docs list RN 0.86+ and New Architecture, Android minSdk 24 (verify against project's Expo SDK).
- Consent: `AdsConsent` wraps Google's UMP SDK; call `mobileAds().initialize()` after consent gathered; UMP uses prior-session consent status; `delayAppMeasurementInit` option exists — [consent docs](https://app.unpkg.com/react-native-google-mobile-ads@16.0.3/files/docs/european-user-consent.mdx).
- Families: choosing only child age groups in Play Console makes AdMob serve Families-compliant ads; child-directed apps must use Families self-certified ad SDKs; rewarded ads that interrupt must be closeable after 5 s — [Google Play Families Ads policy](https://support.google.com/googleplay/android-developer/answer/12918983), [AdMob](https://support.google.com/admob/answer/6223431).

### Inferences
- Design implications: rewarded flow must handle "no ad available" (hide/disable button gracefully), consent not yet granted, and offline use; rewards should be granted only on the completion event. Target audience in Play Console should be 13+/general, not children, to avoid Families restrictions. Dev build already needed for Skia/perf builds, so no extra tooling friction (inference from project memory).

### Gaps
- Precise Expo Go (unsupported) statement not confirmed on fetched page; EEA UMP legal requirement text not fetched; iOS ATT requirements not researched.

