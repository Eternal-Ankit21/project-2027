# PROJECT 2027 — THE FINAL TRANSMISSION

A dark, cinematic New Year 2027 digital greeting experience built with pure **HTML5, CSS3, and Vanilla JavaScript** — zero frameworks, zero dependencies, zero data collection, and an original synthesized Web Audio soundtrack.

## Experience Flow

1. **Scene 1 — Unknown Transmission**: Pure black opening, subtle golden dust, orbital telemetry reticle, controlled glitch effects, `INCOMING TRANSMISSION` / `SOURCE: UNKNOWN` / `DESTINATION: YOUR HEART`, and a single `ENTER EXPERIENCE` CTA.
2. **Scene 2 — The Mystery**: Four poetic lines revealed one by one with focal blur-to-sharp cinematic pacing (tap anywhere or wait to advance).
3. **Scene 3 — Countdown & 2027 Reveal**: Dramatic `03 → 02 → 01` countdown, held silence, light flash, controlled glitch transition, huge metallic gold `2027`, golden supernova explosion, and multi-layered fireworks.
4. **Scene 4 — The Heartfelt Message**: Seven individually animated paragraphs with gentle pause/resume and next controls.
5. **Scene 5 — The Final Signature**: Warm golden glow, `"THIS MESSAGE WAS MADE JUST FOR YOU."`, `"With love, ANKIT"`, your recorded voice wish (`assets/final-wish.mp3`), and a replay button.

## Adding Your Recorded Voice Wish

Place your own recorded MP3 saying **"Happy New Year!"** at:

```text
assets/final-wish.mp3
```

When the final signature appears, the experience automatically plays your recording at a comfortable volume, ducks the background soundtrack gently while you speak, and restores the soundtrack smoothly afterward. If the browser blocks autoplay, a subtle *"Tap to hear my wish"* fallback appears; if the file is missing, Scene 5 continues gracefully without breaking.

## Personalizing Your Name

You have two effortless options (nothing is stored or collected):

1. **Edit the default in code**: Open `script.js` and update `CONFIG.senderName`:
   ```js
   const CONFIG = {
     senderName: 'Your Name',
     ...
   };
   ```
2. **Personalize via WhatsApp link**: Append `?from=YourName` to your hosted URL:
   ```text
   https://your-site.netlify.app/?from=ANKIT
   ```

## Free Static Hosting

Because there is no build step or backend, you can deploy this folder directly to any free static host:

- **Netlify Drop**: Drag and drop the `PROJECT 2027` folder onto [app.netlify.com/drop](https://app.netlify.com/drop).
- **GitHub Pages**: Push the files to a GitHub repository → *Settings* → *Pages* → deploy from the root branch.
- **Cloudflare Pages / Vercel**: Connect the repo or upload the folder with no build command and output directory set to `.`.

## WhatsApp Link Preview Tip

`assets/og-preview.svg` is included for crisp vector social previews. Some messaging apps (including WhatsApp) render **PNG/JPG** Open Graph thumbnails most reliably. If you want a rich thumbnail card inside WhatsApp chats:

1. Export `assets/og-preview.svg` as a `1200×630` PNG named `assets/og-preview.png`.
2. Update the two `og:image` and `twitter:image` tags in `index.html` to point to the full `https://` URL of `assets/og-preview.png`.

## Accessibility & Performance

- Respects `prefers-reduced-motion` automatically.
- Works completely with or without sound; Web Audio starts only after the user taps `ENTER EXPERIENCE` or the audio icon.
- Keeps the viewport uncluttered with only subtle floating Audio and Fullscreen controls (Fullscreen appears automatically on browsers that support the Fullscreen API).
- DPR-capped dual-canvas rendering (`bg-canvas` + `fx-canvas`) optimized for mobile GPUs.
