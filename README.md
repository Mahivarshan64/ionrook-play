# Don't touch anything

play.ionrook.com. A page made of letters you can break. They fix themselves.

Vite with plain HTML, CSS and JavaScript. matter-js handles the physics and gsap the timelines. There is no framework.

## How to run it

You need Node.js 18 or newer.

1. Open a terminal in this folder.
2. Run `npm install` (first time only).
3. Run `npm run dev`.
4. Open the address it prints, usually http://localhost:5173.

To check the production build locally:

1. Run `npm run build`. The site is written to `dist`.
2. Run `npm run preview` and open the address it prints.

### Testing on your phone

1. Run `npm run dev -- --host`.
2. On a phone on the same wifi, open the "Network" address it prints.
3. Tilt and shake on iPhone need HTTPS. They only work on the deployed site, not on the local address.

## Recording reels

| Link | Opens |
| --- | --- |
| `?ch=gravity` | GRAVITY |
| `?ch=rubber` | RUBBER |
| `?ch=magnet` | MAGNET |
| `?ch=chaos` | CHAOS |
| `?ch=world` | WORLD |
| `?ch=satisfying` | SATISFYING: bubble wrap, sand, slime, cut the rope |
| `?ch=bad` | BAD WEBSITE: cookie banner, popups, loader, shrinking x, endless form |
| `?ch=press` | the red button |
| `?ch=end` | the ending |
| `?reel=1` | hides the counters, chapter number and skip link, and shows a ripple wherever a finger touches; find toasts still show |
| `?fresh=1` | forgets saved finds, so a recording starts at "found 0 of 40" |

Combine them: `https://play.ionrook.com/?ch=rubber&reel=1`.

## How to deploy to play.ionrook.com on Vercel

`vercel.json` already sets the build. Vercel only needs the repo and the domain.

1. Push this folder to a GitHub repository.
2. In Vercel, choose Add New, then Project, and import that repository.
3. Leave the settings as Vercel detects them (Vite, `npm run build`, output `dist`). Press Deploy.
4. When it finishes, open the project and go to Settings, then Domains. Add `play.ionrook.com`.
5. Vercel shows a DNS record to add, normally a CNAME named `play` pointing to `cname.vercel-dns.com`. Add exactly what it shows at the company that manages ionrook.com's DNS. This only adds a subdomain; ionrook.com itself is untouched.
6. Wait for the domain to turn green in Vercel (minutes, sometimes up to an hour). HTTPS is issued automatically.
7. From then on, every push to the main branch deploys on its own.

Without GitHub: run `npm i -g vercel`, then `vercel` in this folder, then `vercel --prod`. Steps 4 to 6 are the same.

## Before going live

- `public/og.png` is a placeholder share image (1200x630). Replace it with the final one, using the same file name and size.
- `public/favicon.svg` is a placeholder. Replace it with the IONROOK mark.
- After deploying, paste the link into a WhatsApp or Instagram DM to check the preview card.

## Object images

The props and the rook are photos of real objects. The 2048px masters live in `art/objects/` (not in git; keep a backup). To add or change one:

1. Put the PNG (transparent background) in `art/objects/`, named as in `src/objects/registry.js`.
2. Run `npm run objects` (needs Python 3 and Pillow: `pip install pillow`). It trims the image, writes `public/objects/<name>.webp` and `.png` at 512px (the rook 768px), and traces the shape the physics uses into `src/objects/shapes.json`.
3. Commit `public/objects/` and `src/objects/shapes.json`.

A missing image shows as a flat silhouette with the same shape, so nothing breaks.

## Structure

```
src/core      physics rig, input, sound, fonts, chapter manager, letters, springs, reel mode
src/chapters  one file per chapter
src/fx        particles, ink, trail, shatter, scramble, goo, scroll warp
src/objects   the rook, props per chapter, their physics and finds
src/scroll    the gaps between chapters and their scroll-story scenes
src/styles    tokens.css, base.css, chapters.css, objects.css
public/fonts  self-hosted variable fonts (Latin subset)
```

PROJECT_STATE.md records what is done and what is open.
