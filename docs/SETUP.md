# Setting up accounts, AI wording and a site

The app runs without any of this. Set up only the parts you need.

Copy `.env.example` to `.env.local`, fill in the values, and start the app
again. Git ignores `.env.local`. Never commit a key.

## Google login and saved progress

Without this, progress stays in one browser and the Google button is hidden.

1. Make a project on [Supabase](https://supabase.com).
2. Run every file in `supabase/migrations`, in order of their numbers, in the
   project's SQL editor. They make the tables and the rules that let each player
   read only their own rows.
3. In [Google Cloud](https://console.cloud.google.com), make an OAuth client of
   the type "Web application". Its redirect address is
   `https://<your project>.supabase.co/auth/v1/callback`.
4. In Supabase, open the Google provider in the sign-in settings. Turn it on and
   enter the client's ID and secret. The secret stays there and never goes in
   the app.
5. In Supabase's address settings, set the Site URL to your site and add
   `http://localhost:3000/**` and your site's address, ending in `/**`, to the
   redirect addresses.
6. Fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
   Both are meant to be public. The rules in the database protect the data.

[src/lib/progress/README.md](../src/lib/progress/README.md) explains how saving
works.

## Feedback

"Give feedback" in the menu uses the same Supabase project and shows once its two
values are filled in. The migrations make what it needs. Read what people send in
the Supabase dashboard:

- The words are in the table `feedback`.
- The screenshots are in Storage, in the private bucket `feedback`. Each folder
  has the `id` of its row as its name.

It takes 100 messages a day and keeps 1,000 screenshots. When the bucket is full,
messages arrive without pictures until you delete some.

## AI wording for the biggest mistakes

The app writes its own sentence for every move. With this on, a model on
Cloudflare rewords the biggest mistakes. If it fails or its free allowance is
used up, the app's own sentences stay.

Fill in `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_AI_TOKEN`, a token that may use
Workers AI. The token is secret, so don't add `NEXT_PUBLIC_` to its name.

## Your own site

The app is made for [Vercel](https://vercel.com): import your fork and add the
same values under Environment Variables. Another host needs to run Next.js, with
`npm run build` and `npm start`.

`vercel.json` publishes only `main`. Vercel's free plan stops at 100 deployments a
day, and copies of every branch would use them up.

To count visits, turn on Web Analytics for the project in Vercel and publish
again. `src/screens/visits` leaves usernames and game ids out of what is sent.

If other people can use your version, the [licence](../LICENCE) asks you to offer
them its source code. Before you open it, change the name, addresses and source link in `src/config/app.ts`, and read `src/screens/privacy`, because that
policy describes our site and not yours.
