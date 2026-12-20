# Screenshots

These are real screenshots of the running application, not mockups. They were captured with [`scripts/capture-screenshots.mjs`](../scripts/capture-screenshots.mjs) (Playwright, Chromium, 1440×900 desktop and 390×844 mobile).

To recapture them against any running instance:

```bash
node scripts/capture-screenshots.mjs https://your-deployment.example
```

The script creates a *Product launch plan* document as Alex, shares it with Sarah, and imports `e2e/fixtures/roadmap.md`.

| # | File | Shows | Required |
|---|---|---|---|
| 1 | `01-login.png` | Demo account picker, with the demo-only notice | — |
| 2 | `02-dashboard.png` | Dashboard: sidebar, recently-edited cards, document table, owner and sharing badges | ✅ Dashboard |
| 3 | `03-rich-text-editor.png` | Editor: H1/H2, bold/italic/underline, bullet and numbered lists, *Saved* status | ✅ Document editor · ✅ Rich-text formatting |
| 4 | `04a-import-dialog.png` | Import dialog listing supported formats and the size limit | ✅ File import |
| 5 | `04b-imported-markdown.png` | A Markdown file imported into an editable document | ✅ File import |
| 6 | `05-share-dialog.png` | Share dialog: owner, Sarah with *Can edit*, plus the confirmation toast | ✅ Sharing dialog |
| 7 | `06-shared-with-me.png` | Sarah's *Shared with me* view, showing owner Alex | ✅ Shared with Me |
| 8 | `07-access-denied.png` | Jordan opening Alex's document URL and being refused | — |
| 9 | `08-mobile-dashboard.png` | Mobile dashboard | — |
| 10 | `09-mobile-editor.png` | Mobile editor | — |
