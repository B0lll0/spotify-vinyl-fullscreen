# Spotify Vinyl Fullscreen

A [Spicetify](https://spicetify.app/) extension that adds a **Vinyl Style** toggle button directly inside Spotify Desktop's native **Fullscreen / Cinema Mode** toolbar — turning your now-playing screen into an interactive, dynamic turntable with artwork-extracted colors and real platter physics.

<p align="center">
  <img src="assets/showcase-vice.png" alt="Multi-Color Cinematic Artwork Mode" width="100%" />
</p>

## Screenshots

### Multi-Tone Cinematic Artwork Backgrounds & 2-Tone Vinyl Labels
The background builds a live, gently drifting multi-color ambient mesh directly from the album artwork (avoiding flat washed-out tones), while the vinyl's center label mirrors the artwork's signature colors as a crisp two-tone gradient.

| Neon / Sunset Artwork | Rich Dark Artwork |
| :---: | :---: |
| ![Vice City Sunset Mode](assets/showcase-vice.png) | ![Crimson Artwork Mode](assets/showcase-crimson.png) |

| Pastel Artwork | Studio Light Mode |
| :---: | :---: |
| ![Pastel Artwork Mode](assets/showcase-pastel.png) | ![Studio Light Mode](assets/showcase-studio-light.png) |

### Running Live in Spotify (RTL & Arabic Support)

<p align="center">
  <img src="assets/spotify-in-app.jpg" alt="Spotify In-App Preview" width="85%" />
</p>

---

## Features

- **Native Fullscreen Toolbar Integration**: Adds a **Vinyl + Tonearm** button directly inside Spotify's Fullscreen / Cinema Mode switcher bar (next to Cover, Canvas/Video, Artist, and Lyrics). Click any other mode to switch right back.
- **Dynamic Artwork Palette**:
  - **Cinematic multi-color backdrop**: extracts the top signature hues using true RGB chroma (so bright/white + bold-accent covers stay rich and never wash out into flat pale pink) and layers a gently drifting blurred-artwork ambient mesh behind the turntable.
  - **Two-tone gradient vinyl center label**: pulls the artwork's primary and secondary vibrant colors into a diagonal label gradient with automatic crisp light/dark text contrast.
  - Spotify's top toolbar icons and the tonearm automatically adapt between light and dark contrast.
- **Dynamic Turntable Physics**:
  - **Smooth platter inertia**: smoothly spins up on Play and coasts to a gentle stop on Pause.
  - **Live progress-tracking tonearm**: gradually tracks inward across the vinyl grooves from `0%` to `100%` of the track and glides smoothly when seeking.
  - **Record swap animation**: changing tracks lifts the tonearm, tucks the vinyl partway back into the album sleeve, and slides out the new pressing.
  - **Artwork-tinted reflections & breathing halo**: subtle organic light shimmer across the vinyl grooves.
- **RTL & International Typography**: Native `dir="auto"` support for Arabic, Hebrew, and Latin track/artist names, plus live `elapsed / total` time on the label.
- **Zero-clutter Ambient Mode**: Controls hide automatically with Spotify's native ambient/idle mode.

---

## Quick Setup (For Any New User)

### Prerequisites
- **Spotify Desktop** installed from [spotify.com/download](https://www.spotify.com/download)
  > **Windows note:** Use the classic Spotify Desktop installer from Spotify's website — **not** the Microsoft Store version (Spicetify does not support the Microsoft Store build).

---

### Option 1: Windows Automatic Setup (Recommended)

This script automatically installs **Spicetify** if you don't have it yet, backs up Spotify safely, installs `vinyl-fullscreen.js`, and applies it to Spotify.

Open **PowerShell** and run:

```powershell
git clone https://github.com/B0lll0/spotify-vinyl-fullscreen.git
cd spotify-vinyl-fullscreen
.\install.ps1
```

> **No Git?** Download the ZIP from GitHub (**Code → Download ZIP**), extract it, open PowerShell in that folder, and run:
> ```powershell
> powershell -ExecutionPolicy Bypass -File .\install.ps1
> ```

---

### Option 2: macOS / Linux Automatic Setup

Open **Terminal** and run:

```bash
git clone https://github.com/B0lll0/spotify-vinyl-fullscreen.git
cd spotify-vinyl-fullscreen
chmod +x install.sh
./install.sh
```

---

### Option 3: Manual Setup (If You Already Use Spicetify)

1. Download [`vinyl-fullscreen.js`](vinyl-fullscreen.js).
2. Copy it into your Spicetify `Extensions` folder:
   - **Windows:** `%APPDATA%\spicetify\Extensions\vinyl-fullscreen.js`
   - **macOS / Linux:** `~/.config/spicetify/Extensions/vinyl-fullscreen.js`
3. Enable and apply the extension:
   ```bash
   spicetify config extensions vinyl-fullscreen.js
   spicetify apply
   ```

---

## How to Use

1. Open **Spotify** and start playing any track.
2. Click the **Fullscreen** button in the bottom-right corner of Spotify (or open Cinema Mode).
3. Click the **Vinyl** icon in the top-right toolbar (right next to Lyrics) — or press **`Alt + V`**.

### Controls & Shortcuts

| Action | Control |
| --- | --- |
| Toggle Vinyl Style | Click the **Vinyl** icon in the Fullscreen toolbar or press `Alt + V` |
| Switch back to Cover / Video / Artist / Lyrics | Click any of those icons in the same toolbar |
| Play / Pause | Click the **vinyl record**, click the **tonearm**, or press `Space` |
| Scrub track ±5 seconds | Scroll your **mouse wheel** over the vinyl record |
| Cycle background theme (`Artwork Color` / `Studio Light` / `Studio Dark`) | Press `T` |

---

## Preview Locally in a Browser

Want to test or customize the visuals before applying to Spotify? Simply open [`preview.html`](preview.html) in any browser — it runs the exact `vinyl-fullscreen.js` extension with simulated tracks.

---

## Updating, Uninstalling, or After a Spotify Update

- **After Spotify updates itself:** Spicetify extensions may need to be re-applied. Run:
  ```bash
  spicetify backup apply
  ```
- **Uninstall Vinyl Fullscreen:**
  - **Windows:** `.\install.ps1 -Uninstall`
  - **macOS / Linux:** `./install.sh --uninstall`
- **Restore 100% stock Spotify:**
  ```bash
  spicetify restore
  ```

---

## License

[MIT](LICENSE)
