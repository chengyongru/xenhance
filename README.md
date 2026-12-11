# X Enhance

One userscript for X: open detailed post analytics, hide labeled ads, and watch videos without following an advertising link. Previously **XJA** (X Jump to Analytics).

## Install

With Tampermonkey or Violentmonkey installed, [install X Enhance](https://raw.githubusercontent.com/chengyongru/xenhance/main/x-detailed-analytics-link.user.js), confirm the requested permissions, and reload X. If the file opens as text, paste it into a new userscript and save it.

**Upgrading:** once X Enhance is enabled, disable any separate **X: View detailed post analytics** or **X 视频原地播放（去掉外链遮罩）** entry. Only one script should be active. Select your preferred video mode again if you used the standalone filter.

## Use

- **Detailed analytics:** open a post’s native analytics dialog and click **View detailed analytics** beside **Boost post**. It uses the current post or reply ID; Articles work when X supplies their carrier post ID. No link is added if the Boost control is missing. X still controls access to analytics.
- **Labeled ads:** posts with a source link such as `来自 g123.jp 的广告` or `Ad from example.com` are hidden in either video mode. Mentioning a domain or the word “ad” in a post is not enough.
- **Linked videos:** by default, hide posts whose video is covered by an external link. To watch instead, choose **Play linked videos inline instead** (「改为保留视频，只去广告链接」) in the userscript menu. On supported cards, the original player gets native controls. An image-only card has no video to play. Ordinary video posts and text links are left alone.

Filtering changes only the local page, not your account. Detection depends on X’s layout and labels; it is not a general-purpose ad blocker. The script makes no network requests, reads no cookies, and sends no telemetry. The userscript manager stores the video-mode preference locally.

Unofficial; not affiliated with X. See [X’s automation rules](https://help.x.com/en/rules-and-policies/x-automation) and the [MIT license](LICENSE).
