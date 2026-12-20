// NAME: Vinyl Fullscreen
// AUTHOR: Antigravity
// DESCRIPTION: Adds a native Vinyl Style toggle button directly into Spotify's Fullscreen / Cinema Mode toolbar, with a spinning vinyl record, dynamic album-colored center label, and animated tonearm.

(function VinylFullscreenExtension() {
  if (window.__VINYL_FULLSCREEN_LOADED__) return;
  window.__VINYL_FULLSCREEN_LOADED__ = true;

  const STORAGE_KEY = "vinyl-fullscreen-settings-v3";
  const PREV_STORAGE_KEY = "vinyl-fullscreen-settings-v2";
  const DEFAULT_SETTINGS = {
    theme: "artwork", // "artwork" | "light" | "dark"
    active: true,
    spinSpeedSeconds: 14,
  };

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
      }
      // Migrate active state from v2 while defaulting to the new Artwork Color background
      const prevRaw = localStorage.getItem(PREV_STORAGE_KEY);
      if (prevRaw) {
        const prev = JSON.parse(prevRaw);
        return {
          ...DEFAULT_SETTINGS,
          active: typeof prev.active === "boolean" ? prev.active : true,
          spinSpeedSeconds: prev.spinSpeedSeconds || DEFAULT_SETTINGS.spinSpeedSeconds,
        };
      }
      return { ...DEFAULT_SETTINGS };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings(next) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
  }

  // ---------------------------------------------------------------------------
  // Dynamic Vinyl Label Color Extraction (Album Art -> Authentic Vinyl Label)
  // ---------------------------------------------------------------------------
  function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r:
          h = (g - b) / d + (g < b ? 6 : 0);
          break;
        case g:
          h = (b - r) / d + 2;
          break;
        case b:
          h = (r - g) / d + 4;
          break;
      }
      h /= 6;
    }
    return [h * 360, s, l];
  }

  function hslToRgb(h, s, l) {
    h = (((h % 360) + 360) % 360) / 360;
    let r, g, b;
    if (s === 0) {
      r = g = b = l;
    } else {
      const hue2rgb = (p, q, t) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1 / 3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1 / 3);
    }
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
  }

  function rgbToHex(r, g, b) {
    return (
      "#" +
      [r, g, b]
        .map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0"))
        .join("")
    );
  }

  function hexToRgb(hex) {
    const clean = hex.replace("#", "").trim();
    if (clean.length === 3) {
      return [
        parseInt(clean[0] + clean[0], 16),
        parseInt(clean[1] + clean[1], 16),
        parseInt(clean[2] + clean[2], 16),
      ];
    }
    if (clean.length >= 6) {
      return [
        parseInt(clean.slice(0, 2), 16),
        parseInt(clean.slice(2, 4), 16),
        parseInt(clean.slice(4, 6), 16),
      ];
    }
    return [230, 184, 230];
  }

  function relativeLuminance(r, g, b) {
    const [rs, gs, bs] = [r, g, b].map((c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
  }

  function rgbChroma(r, g, b) {
    return (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
  }

  function craftArtworkBackgroundFromRgb(r, g, b, secondaryRgb = null, allowPastel = false) {
    const [h, s, l] = rgbToHsl(r, g, b);
    const chroma = rgbChroma(r, g, b);

    // Pure / near-neutral artwork (grayscale, B&W, or clean white without bold accent)
    if (chroma < 0.09) {
      if (l > 0.72) {
        return { bgCenter: "#f4f4f6", bgMid: "#ededf2", bgEdge: "#e4e5eb", isLightBg: true };
      }
      return { bgCenter: "#24242a", bgMid: "#19191f", bgEdge: "#101014", isLightBg: false };
    }

    // Only keep a luminous pastel surface when the artwork itself is truly pastel-dominant (e.g. Lover).
    if (allowPastel && l >= 0.7 && chroma >= 0.15) {
      const centerL = Math.min(0.84, Math.max(0.74, l));
      const centerS = Math.min(0.62, Math.max(0.32, s * 0.88));
      const edgeL = Math.max(0.66, centerL - 0.07);
      const [cr, cg, cb] = hslToRgb(h, centerS, centerL);
      const [er, eg, eb] = hslToRgb(h, Math.min(0.68, centerS * 1.06), edgeL);
      let bgMid = rgbToHex(cr, cg, cb);
      if (secondaryRgb) {
        const [sh, ss] = rgbToHsl(secondaryRgb[0], secondaryRgb[1], secondaryRgb[2]);
        const [mr, mg, mb] = hslToRgb(sh, Math.min(0.64, Math.max(0.3, ss * 0.85)), Math.min(0.82, centerL - 0.03));
        bgMid = rgbToHex(mr, mg, mb);
      }
      return {
        bgCenter: rgbToHex(cr, cg, cb),
        bgMid,
        bgEdge: rgbToHex(er, eg, eb),
        isLightBg: true,
      };
    }

    // Rich, deep, cinematic multi-tone studio palette from the artwork's signature hues
    const centerL = Math.min(0.32, Math.max(0.16, l * 0.56 + 0.04));
    const centerS = Math.min(0.86, Math.max(0.45, s * 0.96));
    const edgeL = Math.max(0.075, centerL * 0.44);
    const edgeS = Math.min(0.9, centerS * 1.05);

    const [cr, cg, cb] = hslToRgb(h, centerS, centerL);
    const [er, eg, eb] = hslToRgb(h, edgeS, edgeL);

    let bgMid = rgbToHex(cr, cg, cb);
    if (secondaryRgb) {
      const [sh, ss, sl] = rgbToHsl(secondaryRgb[0], secondaryRgb[1], secondaryRgb[2]);
      const midL = Math.min(0.28, Math.max(0.14, sl * 0.5 + 0.04));
      const midS = Math.min(0.88, Math.max(0.45, ss * 0.96));
      const [mr, mg, mb] = hslToRgb(sh, midS, midL);
      bgMid = rgbToHex(mr, mg, mb);
    }

    return {
      bgCenter: rgbToHex(cr, cg, cb),
      bgMid,
      bgEdge: rgbToHex(er, eg, eb),
      isLightBg: false,
    };
  }

  function colorDistanceRgb(a, b) {
    const dr = a[0] - b[0];
    const dg = a[1] - b[1];
    const db = a[2] - b[2];
    return Math.sqrt(dr * dr + dg * dg + db * db) / 441.67;
  }

  function craftVinylPaletteFromRgb(labelRgb, dominantBgRgb, secondaryRgb = null, allowPastelBg = false) {
    // Keep the middle label's TRUE rich color straight from the artwork, with a subtle 2-tone
    // artwork gradient when the cover has multiple signature hues (e.g. GTA VI pink + purple/sunset!).
    const [lh, ls, ll] = rgbToHsl(labelRgb[0], labelRgb[1], labelRgb[2]);
    const finalL = ll < 0.26 ? Math.max(0.28, ll + 0.14) : Math.min(0.86, ll);
    const finalS = ls > 0.12 ? Math.min(0.92, Math.max(ls, ls * 1.08)) : ls;
    const [lr, lg, lb] = hslToRgb(lh, finalS, finalL);
    const labelBg = rgbToHex(lr, lg, lb);

    let labelBg2;
    let l2Rgb;
    if (secondaryRgb && colorDistanceRgb(labelRgb, secondaryRgb) > 0.16) {
      const [sh, ss, sl] = rgbToHsl(secondaryRgb[0], secondaryRgb[1], secondaryRgb[2]);
      // Keep the second gradient stop within a harmonious brightness band so label text stays crisp everywhere
      const s2L = Math.min(0.84, Math.max(0.26, finalL * 0.65 + sl * 0.35));
      const s2S = ss > 0.12 ? Math.min(0.92, Math.max(ss, ss * 1.06)) : ss;
      l2Rgb = hslToRgb(sh, s2S, s2L);
      labelBg2 = rgbToHex(l2Rgb[0], l2Rgb[1], l2Rgb[2]);
    } else {
      l2Rgb = hslToRgb((lh + 12) % 360, Math.min(0.92, finalS * 1.06), Math.max(0.2, finalL - 0.08));
      labelBg2 = rgbToHex(l2Rgb[0], l2Rgb[1], l2Rgb[2]);
    }

    const lum1 = relativeLuminance(lr, lg, lb);
    const lum2 = relativeLuminance(l2Rgb[0], l2Rgb[1], l2Rgb[2]);
    const isLightLabel = (lum1 + lum2) / 2 > 0.36;
    const labelText = isLightLabel ? "#1a181e" : "#ffffff";
    const labelSubtext = isLightLabel ? "rgba(26, 24, 30, 0.68)" : "rgba(255, 255, 255, 0.8)";

    const [gr, gg, gb] = hslToRgb(lh, Math.min(0.9, Math.max(0.3, finalS)), Math.max(0.45, Math.min(0.68, finalL)));
    const glowRgb = `${gr}, ${gg}, ${gb}`;

    const bgRgb = dominantBgRgb || [lr, lg, lb];
    const { bgCenter, bgMid, bgEdge, isLightBg } = craftArtworkBackgroundFromRgb(
      bgRgb[0],
      bgRgb[1],
      bgRgb[2],
      secondaryRgb,
      allowPastelBg
    );

    return { labelBg, labelBg2, labelText, labelSubtext, glowRgb, bgCenter, bgMid, bgEdge, isLightBg };
  }

  function craftVinylPaletteFromHsl(h, s, l, isMonochrome = false, dominantBgRgb = null) {
    const labelRgb = isMonochrome ? [224, 221, 215] : hslToRgb(h, s, l);
    return craftVinylPaletteFromRgb(labelRgb, dominantBgRgb || labelRgb, null, false);
  }

  const colorCache = new Map();

  function extractColorViaCanvas(imageUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const size = 48;
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, size, size);
          const data = ctx.getImageData(0, 0, size, size).data;

          // 3D quantized RGB histogram (8x8x8 = 512 bins) capturing the artwork's true colors
          const rgbBins = new Map();
          let pixelCount = 0;

          for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] < 180) continue;
            pixelCount++;
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const chroma = rgbChroma(r, g, b);

            const rq = r >> 5;
            const gq = g >> 5;
            const bq = b >> 5;
            const binKey = (rq << 6) | (gq << 3) | bq;

            let bin = rgbBins.get(binKey);
            if (!bin) {
              bin = { rawCount: 0, rSum: 0, gSum: 0, bSum: 0, chromaSum: 0 };
              rgbBins.set(binKey, bin);
            }
            bin.rawCount += 1;
            bin.rSum += r;
            bin.gSum += g;
            bin.bSum += b;
            bin.chromaSum += chroma;
          }

          if (pixelCount === 0 || rgbBins.size === 0) {
            resolve(craftVinylPaletteFromRgb([224, 221, 215], [34, 34, 40], null, false));
            return;
          }

          const clusters = [];
          let pastelCoverage = 0;
          let richColorCoverage = 0;
          let avgLightness = 0;

          for (const bin of rgbBins.values()) {
            const rgb = [
              Math.round(bin.rSum / bin.rawCount),
              Math.round(bin.gSum / bin.rawCount),
              Math.round(bin.bSum / bin.rawCount),
            ];
            const [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
            const chroma = rgbChroma(rgb[0], rgb[1], rgb[2]);
            const area = bin.rawCount / pixelCount;
            avgLightness += l * area;
            if (chroma >= 0.14 && l >= 0.7) pastelCoverage += area;
            if (chroma >= 0.16 && l < 0.65 && l > 0.1) richColorCoverage += area;
            clusters.push({ rgb, h, s, l, chroma, area, rawCount: bin.rawCount });
          }

          // 1. Pick top 2 distinct signature chromatic colors from the artwork (for rich multi-tone mesh + label!)
          const chromaticClusters = clusters.filter((c) => c.chroma >= 0.15 && c.area >= 0.014);
          let dominantBgRgb;
          let secondaryRgb = null;
          let allowPastelBg = false;

          if (chromaticClusters.length > 0) {
            chromaticClusters.sort((a, b) => {
              // Favor rich vivid mid-tones over washed-out pale peach/pink edges
              const midToneBoostA = a.l >= 0.25 && a.l <= 0.64 ? 1.4 : a.l > 0.84 ? 0.25 : 0.9;
              const midToneBoostB = b.l >= 0.25 && b.l <= 0.64 ? 1.4 : b.l > 0.84 ? 0.25 : 0.9;
              const scoreA = Math.pow(a.area, 0.65) * Math.pow(a.chroma, 1.45) * midToneBoostA;
              const scoreB = Math.pow(b.area, 0.65) * Math.pow(b.chroma, 1.45) * midToneBoostB;
              return scoreB - scoreA;
            });
            const winner = chromaticClusters[0];
            dominantBgRgb = winner.rgb;

            // Find a strong second distinct color (e.g. GTA VI's violet-blue sky + neon magenta + sunset orange)
            for (let i = 1; i < chromaticClusters.length; i++) {
              const cand = chromaticClusters[i];
              if (cand.area >= 0.025 && colorDistanceRgb(winner.rgb, cand.rgb) >= 0.22) {
                secondaryRgb = cand.rgb;
                break;
              }
            }

            // Only use light pastel surface if the entire cover is genuinely bright pastel (e.g. Lover)
            allowPastelBg = avgLightness >= 0.72 && pastelCoverage >= 0.3 && richColorCoverage < 0.08;
          } else {
            clusters.sort((a, b) => b.rawCount - a.rawCount);
            dominantBgRgb = clusters[0].rgb;
          }

          // 2. Middle vinyl label = highest-vibrancy signature color directly from the artwork
          let bestLabelRgb = dominantBgRgb;
          let bestLabelScore = -1;
          const minPixels = Math.max(6, pixelCount * 0.012);

          for (const c of clusters) {
            if (c.rawCount < minPixels) continue;
            if (c.l < 0.14 || c.l > 0.88) continue;

            const vividMidBoost = c.l >= 0.3 && c.l <= 0.66 ? 1.35 : 0.9;
            const vividFactor = c.chroma >= 0.14 ? 0.3 + Math.pow(c.chroma, 1.5) * 2.6 : 0.2;
            const score = Math.pow(c.area, 0.5) * vividFactor * vividMidBoost;

            if (score > bestLabelScore) {
              bestLabelScore = score;
              bestLabelRgb = c.rgb;
            }
          }

          resolve(craftVinylPaletteFromRgb(bestLabelRgb, dominantBgRgb, secondaryRgb, allowPastelBg));
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error("Image load failed"));
      img.src = imageUrl;
    });
  }

  async function extractVinylPalette(imageUrl, trackUri) {
    const cacheKey = imageUrl || trackUri || "default";
    if (colorCache.has(cacheKey)) return colorCache.get(cacheKey);

    let palette = null;

    if (imageUrl) {
      try {
        palette = await extractColorViaCanvas(imageUrl);
      } catch {}
    }

    if (!palette && window.Spicetify?.colorExtractor && trackUri) {
      try {
        const extracted = await Spicetify.colorExtractor(trackUri);
        const labelPick =
          extracted?.LIGHT_VIBRANT ||
          extracted?.VIBRANT ||
          extracted?.PROMINENT ||
          extracted?.DESATURATED;
        const bgPick =
          extracted?.PROMINENT ||
          extracted?.DESATURATED ||
          extracted?.DARK_VIBRANT ||
          labelPick;
        if (labelPick) {
          const [r, g, b] = hexToRgb(labelPick);
          const [h, s, l] = rgbToHsl(r, g, b);
          const bgRgb = bgPick ? hexToRgb(bgPick) : [r, g, b];
          palette = craftVinylPaletteFromHsl(h, s, l, s < 0.12, bgRgb);
        }
      } catch {}
    }

    if (!palette) {
      palette = craftVinylPaletteFromHsl(312, 0.48, 0.8, false, [238, 200, 232]);
    }

    if (colorCache.size > 150) {
      const firstKey = colorCache.keys().next().value;
      colorCache.delete(firstKey);
    }
    colorCache.set(cacheKey, palette);
    return palette;
  }

  // ---------------------------------------------------------------------------
  // Turntable SVG Icons for the Native Fullscreen Toolbar Button
  // ---------------------------------------------------------------------------
  // Outline vinyl + tonearm (inactive state)
  const ICON_VINYL_OUTLINE = `
    <svg data-encore-id="icon" role="img" aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="currentColor" style="width:16px;height:16px;display:block;">
      <path d="M6.8 1.5a5.7 5.7 0 1 0 0 11.4 5.7 5.7 0 0 0 0-11.4ZM2.4 7.2a4.4 4.4 0 1 1 8.8 0 4.4 4.4 0 0 1-8.8 0Z"/>
      <path d="M6.8 5.4a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6Zm0 1.2a.6.6 0 1 1 0 1.2.6.6 0 0 1 0-1.2Z"/>
      <path d="M13.9 2.2a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Zm.65 2.75h-1.3v4.4l-1.55 1.85a.65.65 0 1 0 1 .83l1.7-2.03c.1-.12.15-.27.15-.42V4.95Z"/>
    </svg>
  `;

  // Filled vinyl + tonearm (active state, matching Spotify's filled active radio icons)
  const ICON_VINYL_FILLED = `
    <svg data-encore-id="icon" role="img" aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="currentColor" style="width:16px;height:16px;display:block;">
      <path fill-rule="evenodd" clip-rule="evenodd" d="M6.8 1.4a5.8 5.8 0 1 0 0 11.6 5.8 5.8 0 0 0 0-11.6Zm0 3.7a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2Zm0 1.35a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Z"/>
      <path d="M13.9 2a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5Zm.7 3h-1.4v4.3l-1.6 1.9a.7.7 0 0 0 1.08.9l1.75-2.08c.11-.13.17-.3.17-.47V5Z"/>
    </svg>
  `;

  // ---------------------------------------------------------------------------
  // Styles
  // ---------------------------------------------------------------------------
  function injectStyles() {
    if (document.getElementById("vinyl-fs-styles")) return;
    const style = document.createElement("style");
    style.id = "vinyl-fs-styles";
    style.textContent = `
      @keyframes vinylFsSpin {
        from { transform: rotate(0deg); }
        to   { transform: rotate(360deg); }
      }

      /* Injected Vinyl Style button inside Spotify's native Cinema Mode radiogroup */
      #vfs-cinema-radio-btn {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 32px;
        height: 32px;
        min-width: 32px;
        min-height: 32px;
        padding: 0;
        border: none;
        border-radius: 50%;
        background: transparent;
        color: var(--header-text-color, rgba(255, 255, 255, 0.7));
        cursor: pointer;
        transition: color 0.2s ease, background-color 0.2s ease, transform 0.15s ease;
      }

      #vfs-cinema-radio-btn svg {
        pointer-events: none;
      }

      #vfs-cinema-radio-btn:hover {
        color: var(--text-base, #ffffff);
        background-color: var(--header-buttons-hover-bg, rgba(255, 255, 255, 0.1));
      }

      #vfs-cinema-radio-btn[aria-checked="true"] {
        color: var(--text-base, #ffffff) !important;
      }

      /* Native Spotify 4px active dot underneath our button */
      #vfs-cinema-radio-btn[aria-checked="true"]::after {
        content: "";
        position: absolute;
        bottom: 2px;
        left: 50%;
        transform: translateX(-50%);
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background-color: currentColor;
        display: block;
      }

      /* Visually deactivate sibling radio button dot while Vinyl Style is active */
      .Root__cinema-view[data-vfs-active="true"] div[role="radiogroup"] button[role="radio"]:not(#vfs-cinema-radio-btn) {
        color: var(--header-text-color) !important;
      }
      .Root__cinema-view[data-vfs-active="true"] div[role="radiogroup"] button[role="radio"]:not(#vfs-cinema-radio-btn):hover {
        color: var(--text-base) !important;
      }
      .Root__cinema-view[data-vfs-active="true"] div[role="radiogroup"] button[role="radio"]:not(#vfs-cinema-radio-btn)::after {
        display: none !important;
      }

      /* Adapt Spotify's native Cinema Mode Header bar automatically based on background luminance (light vs dark) */
      .Root__cinema-view[data-vfs-active="true"][data-vfs-surface="light"] .XsSWx3aR_OYA3GMIEk7S,
      .Root__cinema-view[data-vfs-active="true"][data-vfs-surface="light"] [data-vfs-header="true"] {
        --text-base: #1d1d1f !important;
        --text-subdued: rgba(29, 29, 31, 0.56) !important;
        --header-text-color: rgba(29, 29, 31, 0.56) !important;
        --header-buttons-hover-bg: rgba(0, 0, 0, 0.06) !important;
        --background-base: transparent !important;
        --background-tinted-base: rgba(0, 0, 0, 0.06) !important;
        color: #1d1d1f !important;
        background: transparent !important;
        background-image: none !important;
      }

      .Root__cinema-view[data-vfs-active="true"][data-vfs-surface="light"] .XsSWx3aR_OYA3GMIEk7S a,
      .Root__cinema-view[data-vfs-active="true"][data-vfs-surface="light"] .XsSWx3aR_OYA3GMIEk7S span {
        color: #1d1d1f !important;
      }

      .Root__cinema-view[data-vfs-active="true"][data-vfs-surface="light"] .qAGhqb8QI6xCl2jCEKN4 {
        background-color: rgba(29, 29, 31, 0.18) !important;
      }

      .Root__cinema-view[data-vfs-active="true"][data-vfs-surface="light"] [data-vfs-header="true"] button {
        color: rgba(29, 29, 31, 0.58) !important;
      }

      .Root__cinema-view[data-vfs-active="true"][data-vfs-surface="light"] [data-vfs-header="true"] button:hover,
      .Root__cinema-view[data-vfs-active="true"][data-vfs-surface="light"] #vfs-cinema-radio-btn[aria-checked="true"] {
        color: #1d1d1f !important;
      }

      /* Dark surface header styling (crisp white icons on dark dominant artwork / dark studio backgrounds) */
      .Root__cinema-view[data-vfs-active="true"][data-vfs-surface="dark"] .XsSWx3aR_OYA3GMIEk7S,
      .Root__cinema-view[data-vfs-active="true"][data-vfs-surface="dark"] [data-vfs-header="true"] {
        --text-base: #f5f5f7 !important;
        --text-subdued: rgba(245, 245, 247, 0.66) !important;
        --header-text-color: rgba(245, 245, 247, 0.66) !important;
        --header-buttons-hover-bg: rgba(255, 255, 255, 0.1) !important;
        --background-base: transparent !important;
        --background-tinted-base: rgba(255, 255, 255, 0.1) !important;
        color: #f5f5f7 !important;
        background: transparent !important;
        background-image: none !important;
      }

      .Root__cinema-view[data-vfs-active="true"][data-vfs-surface="dark"] .XsSWx3aR_OYA3GMIEk7S a,
      .Root__cinema-view[data-vfs-active="true"][data-vfs-surface="dark"] .XsSWx3aR_OYA3GMIEk7S span {
        color: #f5f5f7 !important;
      }

      .Root__cinema-view[data-vfs-active="true"][data-vfs-surface="dark"] .qAGhqb8QI6xCl2jCEKN4 {
        background-color: rgba(255, 255, 255, 0.22) !important;
      }

      .Root__cinema-view[data-vfs-active="true"][data-vfs-surface="dark"] [data-vfs-header="true"] button {
        color: rgba(255, 255, 255, 0.68) !important;
      }

      .Root__cinema-view[data-vfs-active="true"][data-vfs-surface="dark"] [data-vfs-header="true"] button:hover,
      .Root__cinema-view[data-vfs-active="true"][data-vfs-surface="dark"] #vfs-cinema-radio-btn[aria-checked="true"] {
        color: #ffffff !important;
      }

      /* Hide Spotify's scrolling underlying stage & ambient overlay text while Vinyl Style is active */
      .Root__cinema-view[data-vfs-active="true"] .wtCMUhX_QmNKSCghbq4h {
        overflow: hidden !important;
      }
      .Root__cinema-view[data-vfs-active="true"] .rXpwd1cl8T0XDWfkxwnh {
        opacity: 0 !important;
        pointer-events: none !important;
      }

      /* Main Vinyl Turntable Stage mounted inside .Root__cinema-view (sits right under header z-index:4) */
      #vfs-cinema-stage {
        --vfs-bg: #fafafa;
        --vfs-bg-edge: #f1f1f4;
        --vfs-ink: #1d1d1f;
        --vfs-muted: rgba(29, 29, 31, 0.56);
        --vfs-arm-stroke: rgba(20, 20, 24, 0.12);
        --vfs-arm-fill: rgba(252, 252, 254, 0.92);
        --vfs-arm-shadow: rgba(0, 0, 0, 0.05);
        --vfs-hud-bg: rgba(255, 255, 255, 0.78);
        --vfs-hud-border: rgba(0, 0, 0, 0.09);
        --vfs-label-bg: #26262b;
        --vfs-label-text: #ffffff;
        --vfs-label-subtext: rgba(255, 255, 255, 0.72);
        --vfs-spin-duration: 14s;

        position: absolute;
        inset: 0;
        z-index: 3;
        container-type: size;
        display: flex;
        align-items: center;
        justify-content: center;
        background: linear-gradient(135deg, var(--vfs-bg) 0%, var(--vfs-bg-mid, var(--vfs-bg)) 52%, var(--vfs-bg-edge) 100%);
        color: var(--vfs-ink);
        font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", "CircularSp", Roboto, Helvetica, Arial, sans-serif;
        user-select: none;
        overflow: hidden;
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.14s ease-out, background 0.5s ease;
      }

      .Root__cinema-view[data-vfs-active="true"] #vfs-cinema-stage {
        opacity: 1;
        pointer-events: auto;
      }

      /* Theme Variants */
      #vfs-cinema-stage[data-theme="artwork"] {
        --vfs-bg: var(--vfs-art-bg, #1b1b22);
        --vfs-bg-mid: var(--vfs-art-bg-mid, #16161c);
        --vfs-bg-edge: var(--vfs-art-bg-edge, #0e0e13);
      }

      #vfs-cinema-stage[data-theme="light"] {
        --vfs-bg: #fafafa;
        --vfs-bg-mid: #f5f5f7;
        --vfs-bg-edge: #f0f0f4;
      }

      #vfs-cinema-stage[data-theme="dark"] {
        --vfs-bg: #17171a;
        --vfs-bg-mid: #131317;
        --vfs-bg-edge: #0f0f12;
      }

      /* Surface-adaptive chrome (automatically switches for dark vs light dominant artwork!) */
      #vfs-cinema-stage[data-surface="dark"] {
        --vfs-ink: #f5f5f7;
        --vfs-muted: rgba(245, 245, 247, 0.62);
        --vfs-arm-stroke: rgba(255, 255, 255, 0.28);
        --vfs-arm-fill: rgba(255, 255, 255, 0.14);
        --vfs-arm-shadow: rgba(0, 0, 0, 0.42);
        --vfs-hud-bg: rgba(18, 18, 22, 0.48);
        --vfs-hud-border: rgba(255, 255, 255, 0.18);
      }

      #vfs-cinema-stage[data-surface="light"] {
        --vfs-ink: #1d1d1f;
        --vfs-muted: rgba(29, 29, 31, 0.56);
        --vfs-arm-stroke: rgba(20, 20, 24, 0.16);
        --vfs-arm-fill: rgba(255, 255, 255, 0.72);
        --vfs-arm-shadow: rgba(0, 0, 0, 0.06);
        --vfs-hud-bg: rgba(255, 255, 255, 0.65);
        --vfs-hud-border: rgba(0, 0, 0, 0.1);
      }

      @keyframes vinylAmbientDrift {
        0%   { transform: scale(1.22) translate3d(-2%, -1.5%, 0) rotate(0deg); }
        50%  { transform: scale(1.30) translate3d(2.2%, 1.8%, 0) rotate(3deg); }
        100% { transform: scale(1.22) translate3d(-2%, -1.5%, 0) rotate(0deg); }
      }

      /* Lush multi-color blurred-artwork ambient mesh (gives GTA VI / Apple Music cinematic depth!) */
      .vfs-bg-ambient {
        position: absolute;
        inset: -16%;
        z-index: 0;
        background-position: center;
        background-size: cover;
        filter: blur(76px) saturate(1.75) brightness(0.68) contrast(1.16);
        transform: scale(1.24);
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.65s ease;
        will-change: transform;
      }

      #vfs-cinema-stage[data-theme="artwork"] .vfs-bg-ambient {
        opacity: 0.78;
      }

      #vfs-cinema-stage[data-theme="artwork"].vfs-playing .vfs-bg-ambient {
        animation: vinylAmbientDrift 26s ease-in-out infinite;
      }

      #vfs-cinema-stage[data-theme="artwork"][data-surface="light"] .vfs-bg-ambient {
        filter: blur(82px) saturate(1.45) brightness(1.03) contrast(1.04);
        opacity: 0.65;
      }

      .vfs-bg-vignette {
        position: absolute;
        inset: 0;
        z-index: 1;
        pointer-events: none;
        background: radial-gradient(
          ellipse at 48% 48%,
          rgba(0, 0, 0, 0.04) 24%,
          rgba(0, 0, 0, 0.44) 100%
        );
        opacity: 0;
        transition: opacity 0.5s ease;
      }

      #vfs-cinema-stage[data-theme="artwork"][data-surface="dark"] .vfs-bg-vignette {
        opacity: 1;
      }

      /* Centered Turntable Composition (balanced spacing so tonearm never clips on the right!) */
      .vfs-composition {
        position: relative;
        z-index: 2;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      /* Left: Tilted Physical Album Cover Sleeve (behind the vinyl's left rim, matching the photo) */
      .vfs-sleeve-wrap {
        position: relative;
        z-index: 2;
        width: min(55cqh, 34cqw, 520px);
        aspect-ratio: 1 / 1;
        margin-right: calc(min(55cqh, 34cqw, 520px) * -0.115);
        transform: rotate(-4.8deg) translateY(2.2%);
        transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
        flex-shrink: 0;
      }

      .vfs-sleeve-wrap:hover {
        transform: rotate(-3.5deg) translateY(1.4%) scale(1.01);
      }

      .vfs-sleeve {
        position: relative;
        width: 100%;
        height: 100%;
        border-radius: 3px;
        overflow: hidden;
        background: transparent;
        outline: 1px solid transparent;
        -webkit-backface-visibility: hidden;
        backface-visibility: hidden;
        box-shadow:
          0 26px 56px -12px rgba(0, 0, 0, 0.24),
          0 10px 22px -6px rgba(0, 0, 0, 0.14);
      }

      #vfs-cinema-stage[data-surface="dark"] .vfs-sleeve {
        box-shadow:
          0 32px 70px -10px rgba(0, 0, 0, 0.6),
          0 14px 28px -8px rgba(0, 0, 0, 0.42);
      }

      .vfs-cover-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
        transform: scale(1.01);
        -webkit-backface-visibility: hidden;
        backface-visibility: hidden;
        transition: opacity 0.35s ease;
      }

      .vfs-cover-img:not([src]),
      .vfs-cover-img[src=""] {
        opacity: 0;
      }

      /* Subtle cardboard sleeve sheen (inset cleanly without harsh edge aliasing) */
      .vfs-sleeve::after {
        content: "";
        position: absolute;
        inset: 0;
        pointer-events: none;
        background: linear-gradient(
          135deg,
          rgba(255, 255, 255, 0.08) 0%,
          transparent 40%,
          rgba(0, 0, 0, 0.06) 100%
        );
      }

      @keyframes vinylAmbientPulse {
        0%, 100% { transform: scale(0.98); opacity: 0.32; }
        50%      { transform: scale(1.045); opacity: 0.52; }
      }

      /* Center-Right: Spinning Black Vinyl Record overlapping the sleeve's right edge */
      .vfs-vinyl-wrap {
        position: relative;
        z-index: 3;
        width: min(61cqh, 38cqw, 570px);
        aspect-ratio: 1 / 1;
        border-radius: 50%;
        cursor: pointer;
        flex-shrink: 0;
        transform: translateX(0) scale(1);
        transition:
          transform 0.58s cubic-bezier(0.22, 1, 0.36, 1),
          box-shadow 0.45s ease;
        box-shadow:
          -14px 18px 42px -10px rgba(0, 0, 0, 0.32),
          0 22px 48px -12px rgba(0, 0, 0, 0.22),
          0 6px 14px -4px rgba(0, 0, 0, 0.14);
      }

      .vfs-vinyl-wrap:active {
        transform: translateX(0) scale(0.992);
        transition-duration: 0.1s;
      }

      /* Track-change physical record swap animation (tucks slightly behind sleeve then slides back out) */
      #vfs-cinema-stage.vfs-swapping .vfs-vinyl-wrap {
        transform: translateX(-24%) scale(0.955);
        transition: transform 0.34s cubic-bezier(0.4, 0, 0.2, 1);
      }

      #vfs-cinema-stage.vfs-swapping .vfs-sleeve-wrap {
        transform: rotate(-6deg) translateY(3.2%) scale(0.99);
      }

      /* Dynamic ambient artwork-tinted breathing halo behind the vinyl */
      .vfs-vinyl-wrap::before {
        content: "";
        position: absolute;
        inset: -7%;
        border-radius: 50%;
        z-index: -1;
        pointer-events: none;
        background: radial-gradient(
          circle,
          rgba(var(--vfs-glow-rgb, 230, 184, 230), 0.42) 0%,
          rgba(var(--vfs-glow-rgb, 230, 184, 230), 0.12) 52%,
          transparent 72%
        );
        filter: blur(22px);
        opacity: 0.14;
        transition: opacity 0.8s ease;
      }

      #vfs-cinema-stage.vfs-playing .vfs-vinyl-wrap::before {
        animation: vinylAmbientPulse 4.8s ease-in-out infinite;
      }

      #vfs-cinema-stage[data-surface="dark"] .vfs-vinyl-wrap {
        box-shadow:
          -14px 18px 52px -8px rgba(0, 0, 0, 0.72),
          0 30px 70px -10px rgba(0, 0, 0, 0.68),
          0 0 0 1px rgba(255, 255, 255, 0.09);
      }

      /* Rotating Disc (driven by real turntable inertia physics in JS) */
      .vfs-vinyl-disc {
        position: absolute;
        inset: 0;
        border-radius: 50%;
        background:
          radial-gradient(
            circle,
            transparent 0%,
            transparent 41.5%,
            rgba(255, 255, 255, 0.035) 41.9%,
            transparent 42.4%,
            transparent 60%,
            rgba(255, 255, 255, 0.035) 60.3%,
            transparent 60.8%,
            transparent 77%,
            rgba(255, 255, 255, 0.03) 77.3%,
            transparent 77.8%,
            transparent 97%,
            rgba(255, 255, 255, 0.06) 98.8%,
            #060608 100%
          ),
          repeating-radial-gradient(
            circle at 50% 50%,
            #0d0d10 0px,
            #0d0d10 1.6px,
            #15151a 2.2px,
            #0b0b0e 3.1px
          );
        will-change: transform;
      }

      /* Dynamic Anisotropic Light Reflection (catches subtle artwork tint + breathes organically) */
      .vfs-vinyl-sheen {
        position: absolute;
        inset: 0;
        border-radius: 50%;
        pointer-events: none;
        will-change: transform;
        background:
          conic-gradient(
            from 28deg,
            rgba(255, 255, 255, 0) 0deg,
            rgba(255, 255, 255, 0.095) 22deg,
            rgba(var(--vfs-glow-rgb, 255, 255, 255), 0.11) 34deg,
            rgba(255, 255, 255, 0.015) 48deg,
            rgba(255, 255, 255, 0) 115deg,
            rgba(255, 255, 255, 0) 180deg,
            rgba(255, 255, 255, 0.095) 202deg,
            rgba(var(--vfs-glow-rgb, 255, 255, 255), 0.11) 214deg,
            rgba(255, 255, 255, 0.015) 228deg,
            rgba(255, 255, 255, 0) 300deg,
            rgba(255, 255, 255, 0) 360deg
          );
        -webkit-mask-image: radial-gradient(circle, transparent 0%, transparent 41%, black 42%, black 98.5%, transparent 100%);
        mask-image: radial-gradient(circle, transparent 0%, transparent 41%, black 42%, black 98.5%, transparent 100%);
      }

      /* Dynamic Album-Colored Center Label */
      .vfs-label {
        position: absolute;
        top: 50%;
        left: 50%;
        width: 42.5%;
        height: 42.5%;
        transform: translate(-50%, -50%) rotate(28deg);
        border-radius: 50%;
        background: linear-gradient(135deg, var(--vfs-label-bg) 0%, var(--vfs-label-bg-2, var(--vfs-label-bg)) 100%);
        color: var(--vfs-label-text);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 6%;
        padding: 11% 10% 10%;
        box-sizing: border-box;
        text-align: center;
        box-shadow:
          inset 0 0 0 1px rgba(0, 0, 0, 0.05),
          inset 0 1px 8px rgba(255, 255, 255, 0.2),
          0 0 0 2px #0b0b0d;
        transition: background-color 0.38s ease, color 0.28s ease;
      }

      .vfs-label::before {
        content: "";
        position: absolute;
        inset: 4.5%;
        border-radius: 50%;
        border: 1px solid currentColor;
        opacity: 0.06;
        pointer-events: none;
      }

      .vfs-label-title {
        font-size: clamp(10px, 1.65cqh, 17px);
        font-weight: 700;
        line-height: 1.2;
        letter-spacing: -0.015em;
        max-width: 88%;
        flex-shrink: 0;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        text-overflow: ellipsis;
        word-break: break-word;
      }

      .vfs-spindle {
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background: radial-gradient(circle at 35% 35%, #ffffff 0%, #e4e4ea 65%, #c2c2cc 100%);
        box-shadow:
          inset 0 1px 2px rgba(0, 0, 0, 0.28),
          0 0 0 1px rgba(0, 0, 0, 0.12);
        flex-shrink: 0;
      }

      #vfs-cinema-stage[data-surface="dark"] .vfs-spindle {
        background: radial-gradient(circle at 35% 35%, #383840 0%, #1d1d22 70%, #101014 100%);
      }

      .vfs-label-bottom {
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
      }

      .vfs-label-artist {
        font-size: clamp(9px, 1.35cqh, 13.5px);
        font-weight: 500;
        line-height: 1.25;
        color: var(--vfs-label-subtext);
        max-width: 96%;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        transition: color 0.45s ease;
      }

      .vfs-label-meta {
        font-size: clamp(7px, 0.95cqh, 10px);
        font-weight: 600;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: var(--vfs-label-subtext);
        opacity: 0.58;
        margin-top: 2px;
      }

      /* Far Right: Minimalist Fine-Line Turntable Tonearm */
      .vfs-tonearm-zone {
        position: relative;
        z-index: 4;
        width: min(13cqh, 9cqw, 130px);
        height: min(61cqh, 38cqw, 570px);
        margin-left: min(1.8cqw, 20px);
        flex-shrink: 0;
        cursor: pointer;
      }

      .vfs-tonearm-base {
        position: absolute;
        top: 1.5%;
        left: 50%;
        width: min(11.5cqh, 8cqw, 110px);
        aspect-ratio: 1 / 1;
        transform: translateX(-50%);
        border-radius: 50%;
        border: 1.3px solid var(--vfs-arm-stroke);
        background: radial-gradient(circle at 40% 35%, var(--vfs-arm-fill), transparent 85%);
        box-shadow: 0 4px 16px var(--vfs-arm-shadow);
      }

      .vfs-tonearm-base::after {
        content: "";
        position: absolute;
        inset: 16%;
        border-radius: 50%;
        border: 1px solid var(--vfs-arm-stroke);
      }

      .vfs-tonearm-arm {
        position: absolute;
        top: calc(1.5% + min(11.5cqh, 8cqw, 110px) * 0.5);
        left: 50%;
        width: 0;
        height: 0;
        transform-origin: 0 0;
        transform: rotate(0deg);
        will-change: transform;
      }

      .vfs-tonearm-svg {
        position: absolute;
        top: calc(min(11.5cqh, 8cqw, 110px) * -0.45);
        left: -40px;
        width: 80px;
        height: min(55cqh, 35cqw, 505px);
        overflow: visible;
        filter: drop-shadow(0 5px 10px var(--vfs-arm-shadow));
      }

      @container (max-aspect-ratio: 1 / 1) {
        .vfs-composition {
          flex-direction: column;
          transform: none;
        }
        .vfs-sleeve-wrap {
          width: min(56cqw, 38cqh);
          margin-right: 0;
          margin-bottom: -10%;
        }
        .vfs-vinyl-wrap {
          width: min(62cqw, 42cqh);
        }
        .vfs-tonearm-zone {
          display: none;
        }
      }
    `;
    document.head.appendChild(style);
  }

  // ---------------------------------------------------------------------------
  // Stage Builder
  // ---------------------------------------------------------------------------
  const THEMES = [
    { id: "artwork", label: "Artwork Color" },
    { id: "light", label: "Studio Light" },
    { id: "dark", label: "Studio Dark" },
  ];

  function formatMs(ms) {
    if (!ms || ms < 0) return "0:00";
    const totalSec = Math.floor(ms / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }

    function buildStageElement(settings, onTogglePlay, onWheelScrub) {
    const stage = document.createElement("div");
    stage.id = "vfs-cinema-stage";
    stage.dataset.theme = settings.theme;
    stage.style.setProperty("--vfs-spin-duration", `${settings.spinSpeedSeconds}s`);

    stage.innerHTML = `
      <div class="vfs-bg-ambient"></div>
      <div class="vfs-bg-vignette"></div>
      <div class="vfs-composition">
        <div class="vfs-sleeve-wrap">
          <div class="vfs-sleeve">
            <img class="vfs-cover-img" alt="" />
          </div>
        </div>

        <div class="vfs-vinyl-wrap" title="Click to Play / Pause • Scroll to scrub">
          <div class="vfs-vinyl-disc">
            <div class="vfs-label">
              <div class="vfs-label-title" dir="auto">No Track Playing</div>
              <div class="vfs-spindle"></div>
              <div class="vfs-label-bottom">
                <div class="vfs-label-artist" dir="auto">Spotify</div>
                <div class="vfs-label-meta">33⅓ RPM</div>
              </div>
            </div>
          </div>
          <div class="vfs-vinyl-sheen"></div>
        </div>

        <div class="vfs-tonearm-zone" title="Click tonearm to Play / Pause">
          <div class="vfs-tonearm-base"></div>
          <div class="vfs-tonearm-arm">
            <svg class="vfs-tonearm-svg" viewBox="0 0 80 420" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect x="25" y="16" width="30" height="46" rx="4"
                fill="var(--vfs-arm-fill)"
                stroke="var(--vfs-arm-stroke)"
                stroke-width="1.4" />
              <line x1="25" y1="30" x2="55" y2="30" stroke="var(--vfs-arm-stroke)" stroke-width="1" />
              <rect x="37" y="62" width="6" height="274" rx="3"
                fill="var(--vfs-arm-fill)"
                stroke="var(--vfs-arm-stroke)"
                stroke-width="1.3" />
              <path d="M36 334 L44 334 L42 368 L30 392 L21 387 L33 364 Z"
                fill="var(--vfs-arm-fill)"
                stroke="var(--vfs-arm-stroke)"
                stroke-width="1.3"
                stroke-linejoin="round" />
              <path d="M41 354 Q52 356 54 365"
                stroke="var(--vfs-arm-stroke)"
                stroke-width="1.2"
                stroke-linecap="round"
                fill="none" />
            </svg>
          </div>
        </div>
      </div>
    `;

    const vinylWrap = stage.querySelector(".vfs-vinyl-wrap");
    vinylWrap.addEventListener("click", (e) => {
      e.stopPropagation();
      onTogglePlay();
    });
    vinylWrap.addEventListener(
      "wheel",
      (e) => {
        if (!e.deltaY) return;
        e.preventDefault();
        e.stopPropagation();
        onWheelScrub(e.deltaY > 0 ? 5000 : -5000);
      },
      { passive: false }
    );
    stage.querySelector(".vfs-tonearm-zone").addEventListener("click", (e) => {
      e.stopPropagation();
      onTogglePlay();
    });

    return stage;
  }

  // ---------------------------------------------------------------------------
  // Spotify Track Reader & Main Controller
  // ---------------------------------------------------------------------------
  async function waitForSpotify() {
    while (!window.Spicetify || !Spicetify.Player || !Spicetify.Player.addEventListener || !document.body) {
      await new Promise((r) => setTimeout(r, 180));
    }
  }

  function readCurrentTrack() {
    const data = Spicetify.Player.data || Spicetify.Platform?.PlayerAPI?._state;
    const item = data?.item || data?.track;

    let title = "";
    let artist = "";
    let imageUrl = "";
    let uri = "";
    let duration = Spicetify.Player.getDuration?.() || 0;

    if (item) {
      const meta = item.metadata || {};
      uri = item.uri || "";
      title = item.name || meta.title || "";

      if (Array.isArray(item.artists) && item.artists.length > 0) {
        artist = item.artists.map((a) => a.name).filter(Boolean).join(", ");
      } else if (meta.artist_name) {
        artist = meta.artist_name;
      }

      imageUrl =
        meta.image_xlarge_url ||
        meta.image_large_url ||
        meta.image_url ||
        meta.image_small_url ||
        item.album?.images?.[0]?.url ||
        item.images?.[0]?.url ||
        "";

      if (!duration && meta.duration) {
        duration = Number(meta.duration) || 0;
      }
    }

    // Fallback to Spotify's rendered Now Playing bar DOM if Player.data hasn't finished hydrating
    if (!title) {
      const domTitle = document.querySelector('[data-testid="context-item-info-title"] a, [data-testid="context-item-link"]');
      if (domTitle?.textContent?.trim()) title = domTitle.textContent.trim();
    }
    if (!artist) {
      const domArtists = Array.from(
        document.querySelectorAll('[data-testid="context-item-info-subtitles"] a, [data-testid="context-item-info-artist"]')
      )
        .map((el) => el.textContent?.trim())
        .filter(Boolean);
      if (domArtists.length > 0) artist = domArtists.join(", ");
    }
    if (!imageUrl) {
      const domImg = document.querySelector(
        '.Root__now-playing-bar img[data-testid="cover-art-image"], .Root__cinema-view img[src*="scdn.co"]'
      );
      if (domImg?.src) imageUrl = domImg.src;
    }

    if (!title && !imageUrl) return null;

    if (imageUrl.startsWith("spotify:image:")) {
      imageUrl = "https://i.scdn.co/image/" + imageUrl.slice("spotify:image:".length);
    }

    return {
      uri,
      title: title || "Unknown Track",
      artist: artist || "Spotify",
      imageUrl,
      duration,
    };
  }

  async function main() {
    await waitForSpotify();
    injectStyles();

    const settings = loadSettings();
    let lastTrackKey = "";
    let currentPalette = craftVinylPaletteFromRgb([42, 42, 48], [24, 24, 28]);
    let currentTrack = null;

    // Real turntable physics state (platter inertia + live progress-tracking tonearm)
    const TARGET_SPIN_DEG_PER_SEC = 360 / (settings.spinSpeedSeconds || 14);
    const ARM_OUTER_GROOVE_DEG = 17.5;
    const ARM_INNER_GROOVE_DEG = 31.5;
    let platterAngle = 0;
    let angularVelocity = 0;
    let armAngle = 0;
    let isSwappingRecord = false;
    let swapTimer = null;
    let physicsRafId = null;
    let lastFrameTime = 0;
    let lastTimeUpdateSec = -1;

    function getTrackProgressRatio() {
      const dur = Spicetify.Player.getDuration?.() || currentTrack?.duration || 0;
      if (dur <= 0) return 0;
      const prog = Spicetify.Player.getProgress?.() || 0;
      return Math.min(1, Math.max(0, prog / dur));
    }

    function stepPhysics(now) {
      physicsRafId = null;
      const cinemaRoot = getCinemaRoot();
      const stage = cinemaRoot?.querySelector("#vfs-cinema-stage");
      if (!cinemaRoot || !stage || !settings.active) {
        lastFrameTime = 0;
        return;
      }

      const dt = lastFrameTime ? Math.min(0.05, (now - lastFrameTime) / 1000) : 0.016;
      lastFrameTime = now;

      const playing = Boolean(Spicetify.Player.isPlaying?.()) && !isSwappingRecord;
      const targetVel = playing ? TARGET_SPIN_DEG_PER_SEC : 0;

      // Motor spin-up torque vs heavy-platter friction coast-down
      const velRate = playing ? 4.4 : 2.7;
      angularVelocity += (targetVel - angularVelocity) * (1 - Math.exp(-dt * velRate));
      if (!playing && Math.abs(angularVelocity) < 0.08) angularVelocity = 0;

      platterAngle = (platterAngle + angularVelocity * dt) % 360;
      if (platterAngle < 0) platterAngle += 360;

      // Tonearm tracks smoothly across the vinyl grooves from 0% -> 100% progress
      const ratio = getTrackProgressRatio();
      const targetArm = playing
        ? ARM_OUTER_GROOVE_DEG + (ARM_INNER_GROOVE_DEG - ARM_OUTER_GROOVE_DEG) * ratio
        : 0;
      armAngle += (targetArm - armAngle) * (1 - Math.exp(-dt * 5.2));
      if (Math.abs(targetArm - armAngle) < 0.02) armAngle = targetArm;

      const discEl = stage.querySelector(".vfs-vinyl-disc");
      const sheenEl = stage.querySelector(".vfs-vinyl-sheen");
      const armEl = stage.querySelector(".vfs-tonearm-arm");

      if (discEl) {
        discEl.style.transform = `rotate(${platterAngle.toFixed(2)}deg)`;
      }
      if (sheenEl) {
        // Subtle organic studio-lamp shimmer as the vinyl rotates
        const wobble = Math.sin((platterAngle * Math.PI) / 90) * 3.2;
        sheenEl.style.transform = `rotate(${wobble.toFixed(2)}deg)`;
      }
      if (armEl) {
        armEl.style.transform = `rotate(${armAngle.toFixed(2)}deg)`;
      }

      // Live elapsed / total micro-timestamp on the vinyl center label (updates 1x/sec)
      const progMs = Spicetify.Player.getProgress?.() || 0;
      const durMs = Spicetify.Player.getDuration?.() || currentTrack?.duration || 0;
      const progSec = Math.floor(progMs / 1000);
      if (progSec !== lastTimeUpdateSec) {
        lastTimeUpdateSec = progSec;
        const elMeta = stage.querySelector(".vfs-label-meta");
        if (elMeta && durMs > 0) {
          const text = `${formatMs(progMs)} / ${formatMs(durMs)}`;
          if (elMeta.textContent !== text) elMeta.textContent = text;
        }
      }

      // Keep running only while playing, swapping, or coasting to rest (0% CPU when fully parked)
      const stillMoving =
        playing ||
        isSwappingRecord ||
        Math.abs(angularVelocity) > 0.08 ||
        Math.abs(targetArm - armAngle) > 0.05;

      if (stillMoving) {
        physicsRafId = requestAnimationFrame(stepPhysics);
      } else {
        lastFrameTime = 0;
      }
    }

    function kickPhysicsLoop() {
      if (physicsRafId === null && settings.active && getCinemaRoot()) {
        lastFrameTime = 0;
        physicsRafId = requestAnimationFrame(stepPhysics);
      }
    }

    function handleWheelScrub(deltaMs) {
      const dur = Spicetify.Player.getDuration?.() || currentTrack?.duration || 0;
      if (dur <= 0) return;
      const cur = Spicetify.Player.getProgress?.() || 0;
      const next = Math.min(dur - 500, Math.max(0, cur + deltaMs));
      Spicetify.Player.seek(Math.floor(next));
      // Give the platter a tactile spin impulse matching the scrub direction
      angularVelocity += deltaMs > 0 ? 110 : -110;
      lastTimeUpdateSec = -1;
      kickPhysicsLoop();
    }

    function triggerRecordSwapAnimation() {
      const stage = getCinemaRoot()?.querySelector("#vfs-cinema-stage");
      if (!stage || !settings.active) return;

      isSwappingRecord = true;
      stage.classList.add("vfs-swapping");
      kickPhysicsLoop();

      clearTimeout(swapTimer);
      swapTimer = setTimeout(() => {
        isSwappingRecord = false;
        const activeStage = getCinemaRoot()?.querySelector("#vfs-cinema-stage");
        if (activeStage) activeStage.classList.remove("vfs-swapping");
        kickPhysicsLoop();
      }, 360);
    }

    function getCinemaRoot() {
      return document.querySelector(".Root__cinema-view");
    }

    function getMediaRadioGroup(cinemaRoot) {
      if (!cinemaRoot) return null;
      const groups = cinemaRoot.querySelectorAll('div[role="radiogroup"]');
      for (const g of groups) {
        if (
          g.querySelector('button[role="radio"][value="artwork"]') ||
          g.querySelector('button[role="radio"][value="lyrics"]')
        ) {
          return g;
        }
      }
      return null;
    }

    function resolveSurfaceMode() {
      if (settings.theme === "light") return "light";
      if (settings.theme === "dark") return "dark";
      return currentPalette.isLightBg ? "light" : "dark";
    }

    function updateStageVisuals(stage) {
      if (!stage) return;
      const themeObj = THEMES.find((t) => t.id === settings.theme) || THEMES[0];
      const surface = resolveSurfaceMode();
      if (stage.dataset.theme !== themeObj.id) stage.dataset.theme = themeObj.id;
      if (stage.dataset.surface !== surface) stage.dataset.surface = surface;

      const playing = Boolean(Spicetify.Player.isPlaying?.());
      stage.classList.toggle("vfs-playing", playing);

      stage.style.setProperty("--vfs-label-bg", currentPalette.labelBg);
      stage.style.setProperty("--vfs-label-bg-2", currentPalette.labelBg2 || currentPalette.labelBg);
      stage.style.setProperty("--vfs-label-text", currentPalette.labelText);
      stage.style.setProperty("--vfs-label-subtext", currentPalette.labelSubtext);
      stage.style.setProperty("--vfs-glow-rgb", currentPalette.glowRgb || "230, 184, 230");
      stage.style.setProperty("--vfs-art-bg", currentPalette.bgCenter);
      stage.style.setProperty("--vfs-art-bg-mid", currentPalette.bgMid || currentPalette.bgCenter);
      stage.style.setProperty("--vfs-art-bg-edge", currentPalette.bgEdge);

      if (currentTrack) {
        const elTitle = stage.querySelector(".vfs-label-title");
        const elArtist = stage.querySelector(".vfs-label-artist");
        const elMeta = stage.querySelector(".vfs-label-meta");
        const elCover = stage.querySelector(".vfs-cover-img");

        if (elTitle && elTitle.textContent !== currentTrack.title) {
          elTitle.textContent = currentTrack.title;
        }
        if (elArtist && elArtist.textContent !== currentTrack.artist) {
          elArtist.textContent = currentTrack.artist;
        }
        const progMs = Spicetify.Player.getProgress?.() || 0;
        const metaText = currentTrack.duration
          ? `${formatMs(progMs)} / ${formatMs(currentTrack.duration)}`
          : "33⅓ RPM";
        if (elMeta && elMeta.textContent !== metaText) {
          elMeta.textContent = metaText;
        }

        if (elCover && currentTrack.imageUrl && elCover.src !== currentTrack.imageUrl) {
          elCover.style.opacity = "0.65";
          elCover.src = currentTrack.imageUrl;
          elCover.onload = () => {
            elCover.style.opacity = "1";
          };
        }

        const elAmbient = stage.querySelector(".vfs-bg-ambient");
        if (elAmbient && currentTrack.imageUrl) {
          const desiredBg = `url("${currentTrack.imageUrl}")`;
          if (elAmbient.style.backgroundImage !== desiredBg) {
            elAmbient.style.backgroundImage = desiredBg;
          }
        }
      }

      kickPhysicsLoop();
    }

    function syncCinemaDOMState() {
      const cinemaRoot = getCinemaRoot();
      if (!cinemaRoot) return;

      const activeStr = settings.active ? "true" : "false";
      const surface = resolveSurfaceMode();

      if (cinemaRoot.dataset.vfsActive !== activeStr) cinemaRoot.dataset.vfsActive = activeStr;
      if (cinemaRoot.dataset.vfsTheme !== settings.theme) cinemaRoot.dataset.vfsTheme = settings.theme;
      if (cinemaRoot.dataset.vfsSurface !== surface) cinemaRoot.dataset.vfsSurface = surface;

      const radioGroup = getMediaRadioGroup(cinemaRoot);
      if (radioGroup) {
        const header = radioGroup.closest(".XsSWx3aR_OYA3GMIEk7S") || radioGroup.parentElement?.parentElement;
        if (header && header.dataset.vfsHeader !== "true") {
          header.dataset.vfsHeader = "true";
        }

        const vinylBtn = radioGroup.querySelector("#vfs-cinema-radio-btn");
        if (vinylBtn && vinylBtn.dataset.vfsChecked !== activeStr) {
          vinylBtn.dataset.vfsChecked = activeStr;
          vinylBtn.setAttribute("aria-checked", activeStr);
          vinylBtn.innerHTML = settings.active ? ICON_VINYL_FILLED : ICON_VINYL_OUTLINE;
        }
      }

      const stage = cinemaRoot.querySelector("#vfs-cinema-stage");
      if (stage) {
        updateStageVisuals(stage);
      }
    }

    function setVinylActive(nextActive) {
      settings.active = Boolean(nextActive);
      saveSettings(settings);
      syncCinemaDOMState();
      if (settings.active) {
        refreshTrack(false);
      }
    }

    function cycleTheme() {
      const idx = THEMES.findIndex((t) => t.id === settings.theme);
      settings.theme = THEMES[(idx + 1) % THEMES.length].id;
      saveSettings(settings);
      syncCinemaDOMState();
    }

    function ensureInjectedIntoCinema() {
      const cinemaRoot = getCinemaRoot();
      if (!cinemaRoot) return;

      let injectedAnything = false;

      // 1. Ensure Vinyl Stage is mounted directly inside .Root__cinema-view
      let stage = cinemaRoot.querySelector("#vfs-cinema-stage");
      if (!stage) {
        stage = buildStageElement(
          settings,
          () => Spicetify.Player.togglePlay(),
          (deltaMs) => handleWheelScrub(deltaMs)
        );
        cinemaRoot.appendChild(stage);
        injectedAnything = true;
      }

      // 2. Ensure Vinyl Style button is injected into Spotify's native mode radiogroup
      const radioGroup = getMediaRadioGroup(cinemaRoot);
      if (radioGroup && !radioGroup.querySelector("#vfs-cinema-radio-btn")) {
        const activeStr = settings.active ? "true" : "false";
        const btn = document.createElement("button");
        btn.id = "vfs-cinema-radio-btn";
        btn.type = "button";
        btn.setAttribute("role", "radio");
        btn.setAttribute("value", "vinyl");
        btn.setAttribute("aria-label", "Vinyl style");
        btn.setAttribute("title", "Vinyl style");
        btn.setAttribute("aria-checked", activeStr);
        btn.dataset.vfsChecked = activeStr;
        btn.innerHTML = settings.active ? ICON_VINYL_FILLED : ICON_VINYL_OUTLINE;

        btn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          setVinylActive(!settings.active);
        });

        // Insert right beside the Artwork / Canvas / Artist / Lyrics buttons in that exact toolbar
        radioGroup.appendChild(btn);
        injectedAnything = true;

        // Whenever the user clicks any native Spotify mode button (Cover, Canvas, Artist, Lyrics),
        // automatically turn off Vinyl Style so Spotify switches seamlessly to that view!
        if (!radioGroup.dataset.vfsHooked) {
          radioGroup.dataset.vfsHooked = "true";
          radioGroup.addEventListener(
            "click",
            (e) => {
              const targetBtn = e.target?.closest?.('button[role="radio"]');
              if (targetBtn && targetBtn.id !== "vfs-cinema-radio-btn") {
                if (settings.active) {
                  setVinylActive(false);
                }
              }
            },
            true
          );
        }
      }

      if (injectedAnything) {
        syncCinemaDOMState();
        refreshTrack(false, false);
      } else if (!currentTrack || !currentTrack.imageUrl) {
        refreshTrack(false, false);
      }
    }

    async function refreshTrack(force = false, animateSwap = false) {
      const track = readCurrentTrack();
      if (!track) return;

      const key = `${track.uri}|${track.title}|${track.imageUrl}`;
      const trackChanged = lastTrackKey !== "" && key !== lastTrackKey;
      if (!force && key === lastTrackKey) return;
      lastTrackKey = key;
      currentTrack = track;
      lastTimeUpdateSec = -1;

      if (animateSwap && trackChanged) {
        triggerRecordSwapAnimation();
      }

      syncCinemaDOMState();

      const palette = await extractVinylPalette(track.imageUrl, track.uri);
      currentPalette = palette;
      syncCinemaDOMState();
    }

    // Watch for Spotify opening/updating Cinema Mode / Fullscreen view
    let rafPending = false;
    const observer = new MutationObserver(() => {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(() => {
        rafPending = false;
        ensureInjectedIntoCinema();
      });
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    // Keyboard shortcuts while inside Spotify Cinema / Fullscreen view
    document.addEventListener("keydown", (e) => {
      const cinemaRoot = getCinemaRoot();
      if (!cinemaRoot) return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || document.activeElement?.isContentEditable) return;

      if (e.altKey && e.key.toLowerCase() === "v") {
        e.preventDefault();
        setVinylActive(!settings.active);
      } else if (settings.active && e.key.toLowerCase() === "t" && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        cycleTheme();
      }
    });

    // Subscribe to Spotify playback state
    Spicetify.Player.addEventListener("songchange", () => refreshTrack(true, true));
    Spicetify.Player.addEventListener("onplaypause", () => {
      if (!currentTrack || !currentTrack.imageUrl) {
        refreshTrack(false, false);
      } else {
        syncCinemaDOMState();
      }
      kickPhysicsLoop();
    });
    Spicetify.Player.addEventListener("onprogress", () => {
      const liveUri = (Spicetify.Player.data?.item || Spicetify.Player.data?.track)?.uri || "";
      if (!currentTrack || !currentTrack.imageUrl || (liveUri && liveUri !== currentTrack.uri)) {
        refreshTrack(false, false);
      }
      if (settings.active) kickPhysicsLoop();
    });

    // Initial sync + brief startup hydration retry until Spotify loads the resumed session track
    ensureInjectedIntoCinema();
    refreshTrack(true, false);
    let bootTries = 0;
    const bootTimer = setInterval(() => {
      bootTries++;
      if ((currentTrack && currentTrack.imageUrl) || bootTries >= 30) {
        clearInterval(bootTimer);
        return;
      }
      refreshTrack(false, false);
    }, 350);
  }

  main();
})();
