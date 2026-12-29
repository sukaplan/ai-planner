# Yougently subscription proposal

Keep the beta free. Ask everyone whether they want AI suggestions, regardless of their future subscription. Declining must leave the planner usable. A purchase should never switch on AI sharing.

## One optional paid tier

| Free | Plus |
| --- | --- |
| Unlimited local plans, calendar, history, progress, reminders and all eight help guides | Everything in Free plus a larger monthly allowance for AI plans, follow-up suggestions and replanning |
| A small allowance for trying AI after opting in | A clear remaining allowance and renewal date |

Start by testing a price of US$3.99 monthly or US$29.99 annually, with localized equivalents. These are hypotheses. Measure provider cost per successful plan, retries and the number of sessions people actually use before setting allowances or publishing prices. Count successful AI generations only. Avoid charging for errors, local routines or help exercises.

## When to offer it

Explain the benefit only when a person has used the free allowance and asks for another AI plan. Keep “Use local steps” visible. Never interrupt logging a past event, checking off a task or asking for help. Show the price, renewal interval and cancellation terms before purchase. After cancellation or expiry, retain existing data and all free features.

## Before selling subscriptions

1. Choose an account and recovery model for sharing access across devices. The current browser and iOS stores are separate. Sharing a subscription and syncing private planner data are separate decisions.
2. Use StoreKit 2 for iOS and provide Restore Purchases and Manage Subscription. Verify entitlements and enforce allowances on the backend. Handle refunds, billing retries and expiration.
3. Test purchase, restore, cancellation and offline use in a sandbox. Keep billing independent of the AI permission setting. Use aggregate cost and usage counts without retaining goals or reflections.

No billing, trial, quota change or purchase flow is enabled by this proposal.
