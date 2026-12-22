# X-VDS 3D Simulation
Proprietary. © 2026 AYT.X Developer. All rights reserved.

## Run
    python -m http.server 8000
Open http://localhost:8000. Opening index.html directly from disk will not work.
Needs internet access: Three.js and GSAP load from cdn.jsdelivr.net, Tailwind from cdn.tailwindcss.com.

**Password gate:** Six wrong tries lock the form for 90 seconds.

## Deploy to GitHub Pages
1. Create a repository and upload `index.html`, `app.js`, `README.md` and `julia.jpg`.
2. Settings → Pages → Deploy from a branch → `main`, `/ (root)`.

## Change the password
Run `python -c "import hashlib;print(hashlib.sha256(b'NEW-PASSWORD').hexdigest())"`
and put the result in `HASH` in app.js.

## What is real and what is simulated
- **The gate is for show.** All code runs in the visitor's browser, so it can be bypassed and the
  lockout cleared. Put nothing secret in this site. Real protection needs a server.
- **IP and location** are real when ipwho.is or ipapi.co answers, and marked SIMULATED otherwise.
  The visitor's IP goes to that service; say so in your privacy notice if you publish the site.
- **Devices and load figures are simulated.** The model assumes 2.45 GB RAM and 0.92% CPU per device
  on a dual 12-core, 256 GB workstation. It is not a benchmark. The real X-VDS app runs at most
  65 devices per computer.
- The workstation is a simplified drawing inspired by the HP Z820. Not affiliated with HP.
