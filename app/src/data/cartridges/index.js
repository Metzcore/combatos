// index.js — bundled cartridge registry
//
// These JSON files MIRROR the canonical, authored source at repo-root
// `cartridges/*.json` (validated by app/src/utils/validateCartridge.js and
// its tests). They're copied in here — not imported across the Vite project
// root — because Vite's dev server / build only resolves modules inside its
// root by default; this avoids relying on undocumented fs.allow behavior.
// Same pattern as data/playbook.js mirroring the root-level playbook.csv.
//
// Keep in sync manually when a cartridge changes. If this drifts often
// enough to hurt, promote to a small sync script (see csv_to_js.py for the
// existing precedent) rather than fixing it by hand indefinitely.

import combatosFoundation2026 from './combatos-foundation-2026.json'
import combatosOperator2026 from './combatos-operator-2026.json'
import apexProtocolPhase1 from './apex-protocol-phase1.json'
import pilot01FullBodyBase2026 from './pilot-01-full-body-base-2026.json'
import foundationConditioningPhase1 from './foundation-conditioning-phase1.json'
import fighterStrengthPower2026 from './fighter-strength-power-2026.json'
import fighterStrengthPowerMovement2026 from './fighter-strength-power-movement-2026.json'

export const CARTRIDGES = [combatosFoundation2026, combatosOperator2026, apexProtocolPhase1, pilot01FullBodyBase2026, foundationConditioningPhase1, fighterStrengthPower2026, fighterStrengthPowerMovement2026]

export const CARTRIDGE_BY_ID = new Map(
    CARTRIDGES.map((cartridge) => [cartridge.cartridgeId, cartridge])
)

export default CARTRIDGES
