# CLAUDE.md

**Current version: 2.0.0** (must match `package.json` `version` field)

## Commands

```bash
npm run dev          # Start Vite dev server (localhost:5173)
npm run build        # TypeScript check + production build
npm run typecheck    # TypeScript only
npm run lint         # ESLint (enforces react-hooks/rules-of-hooks)
npm test             # Vitest unit tests
```

## What This Is

MotoTrack 2.0 is a **pure-utility, offline-first PWA** built specifically for maintaining a **2002 Honda Civic SiR (EP3, K20A3)** across two synced surfaces:
- **In-Car (`ep3-s2k-dash` iframe, `800×436` landscape resistive touch):** Auto-detected Car Mode matching `ep3-s2k-dash`'s AP2 S2000 dark amber VFD theme (`#070605` / `#120e0a` / `#ff9d1c`, monospace `tabular-nums`, 76px left rail, zero emojis, no backdrop-blur). Honors `#/fuel?new=1&odometer=314xxx`, `#/maintenance?new=1&odometer=...`, and `postMessage` telemetry updates.
- **Phone / Desktop PWA:** Same S2K Dark Amber default (Light/Dark + accent theme selectable in Settings), responsive mobile bottom nav / desktop sidebar, OCR receipts, GloveBox docs, Tire Set tracker, NHTSA recalls, resale-ready PDF dossier & CSV export.
- **Car ↔ Phone Sync:** Optional Cloudflare Worker + D1 (+ R2 receipts) in `sync-worker/` using LWW delta sync + `deletedAt` soft-delete tombstones and a personal Bearer Sync Key (zero OAuth popups so it works cleanly inside Android WebView iframes).

## Architecture

### Provider Hierarchy
```
DisplayModeProvider   — auto/car/phone detection (iframe or 800x436 viewport)
  ThemeProvider       — dark (default) / light / system
    ColorThemeProvider — s2k (default) / ocean / emerald / electric / sunset
      GarageProvider  — single Dexie v7 live subscription layer, soft deletes, odometer reconciliation
        SyncProvider  — offline-first LWW delta sync on boot, write debounce, and online events
          HashRouter  — 5 routes: /, /maintenance, /fuel, /reports, /settings
```

### Data Layer (`src/db/database.ts`, Dexie v7)
Tables: `vehicles`, `maintenanceRecords`, `fuelRecords`, `reminders`, `documents`, `tireSets`, `recallAcks`.
Legacy gamification tables (`unlockedAchievements`, `healthScoreSnapshots`) are dropped in v7.
All deletes are soft deletes (`deletedAt`) so deletions propagate across Car ↔ Phone sync.

### Key Files
- `src/context/GarageContext.tsx` — Unified CRUD + `reconcileVehicleOdometer` + `swapTireSet`
- `src/context/DisplayModeContext.tsx` — Car Mode (`800×436` / iframe) & Desktop detection
- `src/context/SyncContext.tsx` & `src/services/syncEngine.ts` — LWW delta sync + pairing links
- `src/hooks/useDashBridge.ts` — Deep-link & `postMessage` bridge for `ep3-s2k-dash`
- `src/hooks/useVehicleFormatters.ts` — Active-vehicle unit & currency formatter bindings
- `src/utils/formatters.ts` — `parseLocalDate` (local noon, immune to UTC-midnight shift), km/mi/L/gal/MPG/L100km
- `src/utils/fuelCalc.ts` — Full-tank-anchored math with `missedPreviousFill` break & weighted avg
- `src/utils/reminderLogic.ts` — Supports `km`, `months`, `both` (whichever first), `date`, `needs-baseline`
- `src/utils/recommendedSchedule.ts` — Includes dedicated `getEp3K20Schedule()`
- `src/utils/costOfOwnership.ts` — Operating $/km separated from Mods spend
- `src/utils/pdfExport.ts` & `src/utils/csvExport.ts` — Resale dossier PDF & formula-safe CSV
- `src/components/features/TireSetModal.tsx` — Summer / Winter wheel set km tracker
- `src/components/features/ReminderActionSheet.tsx` — 1-tap Log Service & Reset Reminder
- `sync-worker/` — Self-contained Cloudflare Worker + D1 + R2 sync API
