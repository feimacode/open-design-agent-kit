## What a website can do in each app

| App | From a website | So the dialog gives |
|---|---|---|
| Email | `mailto:` with subject and text | the message, ready to send |
| X | [web intent](https://docs.x.com/x-for-websites/post-button/guides/web-intent) with text and link, no pictures | the post filled in, and up to 4 pictures, 1600×900 |
| Reddit | a submit address with link and title | the link post, and up to 20 pictures, 1080×1350 |
| LinkedIn | a share address with the link only | the link, text to copy, pictures 1080×1350, and a PDF for a document post |
| Instagram | nothing | up to 20 pictures, 1080×1350, or a story, 1080×1920 |
| Xiaohongshu | nothing | up to 18 pictures, 1080×1440, with no web address or QR code on them |
| WeChat | nothing | a QR code to open the page in WeChat, and up to 9 pictures, 1080×1440, the first with a QR code |
| YouTube | nothing | up to 10 square pictures, 1080×1080, for a [post](https://support.google.com/youtube/answer/7124474) |

The Reddit and LinkedIn addresses and the limits of Instagram, Xiaohongshu and WeChat come from common use, not from the apps' own pages, which can't be read automatically. They are in one table at the top of `share.js`.

On a phone, `navigator.share` hands the pictures straight to the app, for all of them. On a computer they are saved, several as one zip, because browsers block a row of downloads.

## Decisions

- **The first picture carries the credit, the others only the design.** A card at the foot names the title, the creator and the address. A page of exactly the picture's shape fills it.
- **Whole designs, never cropped,** on the design's own colours out of focus. Wide slides share an upright picture in twos (threes in a story), and upright cards stand in threes on a wide one, so each stays readable.
- **Chinese words for Xiaohongshu and WeChat,** English for the rest. They are a start: the box can be edited.
- **Drawn in the visitor's browser.** Nothing is uploaded and nothing is counted. One script draws these and the build's link previews.
- **A design's link is its slide view.** Search engines are pointed to the design's page (`rel=canonical`), and social sites to the view (`og:url`).
- **Slides are pictures; the design's page keeps the live deck.** A web page, a film or an interactive design is live in its view.
- **Not included:** counting shares, posting for people through an app's API, and making films in other shapes.
