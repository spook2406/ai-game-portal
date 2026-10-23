# FreePlay Hub — AI Game Portal

English free-online-games portal (良辰美-style MVP): self-hosted HTML5 games + SEO guides + AdSense-ready placeholders.

**Live:** https://spook2406.github.io/ai-game-portal/

## Games
- Snake, 2048, Memory Match, Breakout, Whack-a-Mole, Tic-Tac-Toe (all self-contained HTML5, no third-party iframe dependency)

## Structure
- `index.html` — landing + game grid
- `games/` — playable pages
- `guides/` — SEO articles
- `about.html`, `privacy.html` — AdSense prerequisites
- Ad slots marked with HTML comments for Google AdSense

## Local preview
Open `index.html` in a browser, or:

```bash
python3 -m http.server 8080
```

## License
Site code: MIT. Game implementations are original lightweight demos for this portal.
