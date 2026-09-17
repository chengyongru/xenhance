# XJA

XJA stands for **X Jump to Analytics**. It is a minimal userscript that adds a manual shortcut from X's post analytics dialog to the corresponding detailed analytics page.

## What it does

When X opens a URL shaped like:

```text
https://x.com/{username}/status/{post_id}/analytics
```

XJA adds a **View detailed analytics** link to the leading side of the dialog's action row. The link points to:

```text
https://x.com/i/account_analytics/content/{post_id}
```

The link copies the structure and styling of X's existing **Boost post** control, so it follows the current typography, colors, spacing, focus treatment, and light or dark theme.

## Scope

XJA supports:

- regular posts;
- replies, using the reply's own post ID; and
- Articles when X exposes the Article's carrier post ID through the native analytics URL.

The script deliberately does nothing when it cannot identify both a valid analytics URL and X's native dialog action row.

## Conservative behavior

XJA:

- requires an explicit user click before navigation;
- does not call the X API, GraphQL, or private endpoints;
- does not use `fetch`, `XMLHttpRequest`, or userscript network APIs;
- does not read cookies, authentication tokens, or browser storage;
- does not collect, export, or store analytics data;
- does not post, reply, like, repost, follow, or perform other account actions; and
- does not bypass Premium, authentication, access controls, or rate limits.

The broad `https://x.com/*` match is necessary because X is a single-page application: the analytics dialog can open without a full page load. Outside a matching `/status/{post_id}/analytics` route, the script remains inactive apart from checking the current path when X changes the DOM.

The DOM observer examines only newly added nodes while the dialog is loading. It does not poll, schedule repeated timers, or repeatedly scan the full document.

## Installation

1. Install a userscript manager such as Tampermonkey or Violentmonkey.
2. Open [`x-detailed-analytics-link.user.js`](https://raw.githubusercontent.com/chengyongru/xja/main/x-detailed-analytics-link.user.js).
3. Confirm the installation in your userscript manager.
4. Open the native analytics dialog for one of your posts.

If the raw link is displayed as text instead of opening the installer, create a new userscript, replace its contents with the file contents, and save it.

## Limitations

- X can change its URLs or DOM structure at any time.
- The native **Boost post** control is the conservative layout anchor. If X does not render it, or another extension hides it, XJA will not add its link.
- XJA does not resolve an Article ID through an internal API. It only acts when X provides the carrier post ID in the native analytics URL.
- Availability of detailed analytics remains controlled by X and the signed-in account.

## Policy notice

XJA is an independent, unofficial project and is not affiliated with or endorsed by X Corp.

X's [automation rules](https://help.x.com/en/rules-and-policies/x-automation) use broad language about scripting the X website. XJA does not automate account activity, but this project does not claim that X has approved browser userscripts. Review X's current terms and policies and decide whether the script is appropriate for your account.

## Development

The userscript has no build step or runtime dependencies. Check its syntax with:

```sh
node --check x-detailed-analytics-link.user.js
```

## License

[MIT](LICENSE)
