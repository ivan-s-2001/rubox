# IBM Plex — «На глаз!» typography kit

Unmodified official complete WOFF2 binaries, not subsets. IBM Plex is licensed
under SIL Open Font License 1.1; original copyright and reserved font name are
preserved in LICENSE.txt and font metadata. No runtime external requests.

| Role | File | CSS alias / weight | IBM upstream Git blob |
|---|---|---|---|
| Question, headings, physical signs | plex-condensed-bold.woff2 | Plex Display, 700 | 5f8ab7682f01db84f84064dcef710a984006745a |
| Labels, instructions and names | plex-sans-regular.woff2 | Plex Body, 400 | 9c75d2e7111a534ec1f22efec30395beb4e28c45 |
| Timer, scale, answers and score | plex-mono-semibold.woff2 | Plex Numeric, 600 | a0acc15bd6136037c3d188e97c100673c8b294aa |

Official source paths:
- https://github.com/IBM/plex/blob/master/packages/plex-sans-condensed/fonts/complete/woff2/IBMPlexSansCondensed-Bold.woff2
- https://github.com/IBM/plex/blob/master/packages/plex-sans/fonts/complete/woff2/IBMPlexSans-Regular.woff2
- https://github.com/IBM/plex/blob/master/packages/plex-mono/fonts/complete/woff2/IBMPlexMono-SemiBold.woff2
- https://github.com/IBM/plex/blob/master/LICENSE.txt

Exact source blob SHA is pinned above. No modification or derived font renaming.
CSS aliases only; they do not alter font metadata.

**Verified with FontTools**: 951 / 951 / 1049 mapped code points. Each face covers
the complete Russian А–я range plus Ё/ё, all digits, № ₽ − – — « » … × and
usual punctuation. All ten digit advances are equal (540 / 600 / 600 UPM).
Total binary size 181304 bytes. Full fonts are small enough to preserve coverage.

## CanvasTexture and DOM

Import `/fonts/plex.css` in the TV and phone entry CSS. Use explicit font
family AND weight, e.g. `700 48px "Plex Display"`. Await exact faces before initial
canvas measurement:

```js
await Promise.all([
 document.fonts.load('700 48px "Plex Display"', 'ЁЖИК 0123'),
 document.fonts.load('400 24px "Plex Body"', 'Ёжик — пояснение'),
 document.fonts.load('600 48px "Plex Numeric"', '0123456789−'),
]);
await document.fonts.ready;
// Draw again using the real font; mark texture.needsUpdate = true.
// Recalculate text wrapping / baseline on the final font, not fallback.
```

TV hierarchy (1920×1080 starting point): question 56–72 px display, timer /
reveal 64–120 px mono, labels 24–32 px body. Use the actual canvas projection
and check small 720p TV plus 320px phone. Don't simulate bold on the body.
