# Before the Invite Goes Out

**Both versions were approved. Then the client changed the time.**

[Try the campaign review](https://maydalabs.github.io/before-the-invite-goes-out/) · [Watch the 60-second film](https://maydalabs.github.io/before-the-invite-goes-out/#film) · [Read the transcript](transcript.txt)

[![An envelope with two calendar slips for the same webinar. The English invite says 17:00 in Istanbul and the Turkish one says 16:00.](artwork/before-the-invite-goes-out.png)](https://maydalabs.github.io/before-the-invite-goes-out/)

A logistics software team wants to show how a store can split an order between two warehouses. You have an AI draft, a list of 2,400 rows and two invitations to check before the client signs off.

## Try the last-minute change

1. **Inspect the audience.** Look at ID-0041. One row allows email and another opts out. See which one wins, then apply the audience rules.
2. **Fix the draft.** Match the Istanbul time to 13:00 UTC, replace the old registration link and remove the unsupported promise of 40% fewer returns.
3. **Review both languages.** Mark the English copy reviewed. Approval stays locked until you review the Turkish copy too. Simulate client approval.
4. **Move the webinar one hour later.** The English invite updates first. Find the mismatch, correct it and approve the revised pair.

| Version | Calendar | English · Istanbul | Türkçe · İstanbul | Client decision |
| --- | --- | --- | --- | --- |
| First approval | 13:00 UTC | 16:00 | 16:00 | Approved |
| Client moves the event | 14:00 UTC | 17:00 | 16:00 | On hold |
| Corrected and reviewed again | 14:00 UTC | 17:00 | 17:00 | New approval required |

Undo any fix after sign-off. Both reviews clear and the report closes. Approval applies to the exact version the client saw.

## Who gets an invitation?

The [audience rules](campaign.js#L12) merge 180 duplicate rows into 2,220 distinct IDs. Any opt-out wins, regardless of import order. Excluding 70 opt-outs and then 50 prior registrations leaves **2,100 eligible contacts**. You can inspect a conflicting preference, a previous registration and an eligible pair in the demo.

## What would you tell the client?

After simulated approval, explore the **hypothetical** results. Select a number to see its denominator. Download the same client report in English or Turkish.

| Measure | Calculation | Rate |
| --- | --- | --- |
| Delivery | 2,058 delivered / 2,100 attempted | 98% |
| Unique click rate | 144 clickers / 2,058 delivered | 7.0% |
| Registration after a click | 36 new registrations / 144 clickers | 25% |

Investigate the 42 failed deliveries. We can count 108 people who clicked without registering, but the numbers cannot tell us why. A shorter registration form is one idea to test next time.

## Run offline

Save the [standalone HTML](https://raw.githubusercontent.com/maydalabs/before-the-invite-goes-out/main/index.html) as `index.html` and open it in a browser. The film, artwork, styles and logic are embedded. The [MP4](walkthrough.mp4) and [cover artwork](artwork/cover.svg) are also available separately.

This is an independent exercise with a fictional client, synthetic IDs and illustrative results. The invitation buttons and example URLs are inert. The demo sends no email, creates no registrations and uses no analytics, persistent storage or CRM connection. The report downloads are local text files.

## Check the implementation

Use Node.js 22 or 24. No packages are required.

```sh
node --test test.cjs offline.test.cjs
node build.cjs
git diff --exit-code -- index.html
```

The [build script](build.cjs) combines the [template](template.html), [styles](style.css), [campaign model](campaign.js), [interface](ui.js) and media. When editing, rebuild before running tests. The final command checks for unexpected changes on a clean checkout.

[Model tests](test.cjs) cover 256 combinations of fixes, reviews, approval and revision, along with event times, suppression and report calculations. [Offline tests](offline.test.cjs) check the assembled page and embedded assets. The [CI workflow](.github/workflows/ci.yml) runs both suites on Node 22 and 24.

Mehmet Emin Mayda · MaydaLabs · Built with Codex
