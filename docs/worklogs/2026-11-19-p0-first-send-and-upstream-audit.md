# Diagnóstico y corrección P0 (primer envío en borrador) + Auditoría upstream/PRs P1 — 19/11/2026

## 1. Resumen ejecutivo

- **Estado P0 (código y pruebas automatizadas):** Causa raíz reproducida y corregida en `extension/chatgpt-dom.js`, `extension/content.js` y `src/main/session/input.ts`. Regresiones RED->GREEN verificadas y suites completas del puente/extensión/outbox en verde (`3.161` tests entre `test/content-script.test.ts` + los 7 archivos de entrega/puente/i18n, `npm run typecheck` exit 0, `git diff --check` exit 0, manifiesto ECC v2.2.3 verificado).
- **Límite explícito de P0:** Falta verificación **en vivo** en Chrome + ChatGPT Web tras recargar la extensión / compilar e instalar la nueva versión candidata >2.1.61 en P2/P3. No se declara verificado en navegador real hasta completar esa prueba post-build.
- **Estado P1 (upstream al 19/11/2026):** Última release estable oficial `v2.1.53` (`dac3387f`), canary `4d16de787ea9` (17/11, no estable), `upstream/main` en `4d16de78` (22 merges / 110 commits / 84 archivos sobre `v2.1.53`). **21 PR abiertos** (3 más que el corte del 18/11: `#2221`, `#2220`, `#2219`) y **11 issues abiertos** (1 nuevo: `#2222`). ECC oficial sigue en `v2.2.3`.

---

## 2. Diagnóstico P0: Por qué el primer envío de cada sesión quedaba en borrador

### 2.1 Evidencia forense observada en telemetría local de sesiones anteriores

En el registro local de sesiones e historial durable de outbox (`session-input` + `app.log`), la configuración activa tiene `mentionCore: true`, `mentionPlugins: false`, idioma `es` y tema `midnight`. Se observaron **3 fallos exactos** en primeros envíos en pestaña fría (`offeredMs` 4,1–5,2 s) en días consecutivos, además de **5 recuperaciones ajustadas** que lograron reencolarse por milisegundos:

| ID outbox | Fecha (UTC) | `offeredMs` | `authDelta` | Duración post-auth | `retries` | Estado final / Error registrado |
| --- | --- | --- | --- | --- | --- | --- |
| `2670c7d8` | 2026-11-16 06:12 | 5244 ms | 1667 ms | 1330 ms | 0 | `cancelled` — `native Send was clicked, but its receipt was not confirmed` |
| `76bab12d` | 2026-11-16 06:14 | 648 ms | — | — | 0 | `cancelled` — `ChatGPT ya contiene un borrador sin enviar...` (mismo texto sin markdown ni saltos) |
| `b6004819` | 2026-11-17 12:49 | 4154 ms | 2103 ms | 854 ms | 0 | `cancelled` — `native Send was clicked, but its receipt was not confirmed` |
| `972af74d` | 2026-11-17 12:50 | 686 ms | — | — | 0 | `cancelled` — `ChatGPT ya contiene un borrador sin enviar...` |
| `ce39f176` | 2026-11-18 22:23 | 4138 ms | 7060 ms | 1296 ms | 0 | `cancelled` — `native Send was clicked, but its receipt was not confirmed` |
| `9e7a939b` | 2026-11-18 22:23 | 1043 ms | — | — | 0 | `failed` — `ChatGPT ya contiene un borrador sin enviar...` (mismo texto exacto, 38 s después) |
| `92e8dee4`, `82206807`, `9c3eb222`, `82594e79`, `be909f25` | 13–18/11 | 4991–10681 ms | 778–884 ms | — | 1 | `sent` tras `the page withdrew the authorized Send before clicking it; queued once more` |

**Clave física del fallo:**
1. En los 3 fallos (`2670c7d8`, `b6004819`, `ce39f176`), `failBrowserInput` reportó `RECEIPT_UNCONFIRMED` **entre 854 ms y 1330 ms después de `sendAuthorizedAt`** — es decir, **119 segundos antes** de que pudiera vencer el timeout `DESKTOP_RECEIPT_MS` (120.000 ms). Esto demuestra que `CLF_DOM.send()` abortó **antes de hacer `control.click()`**, nunca llegó al bucle de espera de recibo.
2. En el reintento inmediato con exactamente el mismo texto plano (`ce39f176` -> `9e7a939b`, 507 caracteres sin sintaxis Markdown ni `\n`, 38 s después), `ownResidue` rechazó la entrega porque el compositor contenía `<texto> + chip Core` (el texto solo coincidía tras quitar el chip de mención). Una vez que el usuario pulsaba manualmente Enviar en ChatGPT Web, el compositor quedaba vacío y la pestaña ya hidratada servía los mensajes siguientes con normalidad.

### 2.2 Los cuatro fallos acoplados en el código

1. **`sendAttempted = true` prematuro (`extension/content.js`):** `acceptDesktopInput` marcaba `sendAttempted = true` dentro de `beforeSend` **antes** de que `CLF_DOM.send()` superase las comprobaciones posteriores al `await authorize`, **antes** de `addAppMention()`, **antes** de la espera asíncrona de `settleMention()` (hasta 1500 ms en hidratación en frío) y **antes** de `control.click()`. Cualquier remontaje React o deshabilitación transitoria del botón durante esa ventana abortaba con `send-not-ready` / `mention-changed`, pero `acceptDesktopInput` creía que Send sí se había pulsado (`sendAttempted === true`), saltaba `draft.withdraw()` y reportaba `Native Send receipt was not confirmed.` (cancelando el mensaje sin reintento y dejando texto + chip en el borrador).
2. **Invalidez transitoria del botón Send tras `settleMention` y espera muerta de 1500 ms (`extension/chatgpt-dom.js`):**
   - Tras `addAppMention` (`resumed === true`), `click(true)` abortaba inmediatamente con `send-not-ready` si React deshabilitaba un frame el botón Send mientras ProseMirror procesaba el nodo `@mention`, en vez de esperar su reactivación dentro del presupuesto existente `acceptanceTimeoutMs` sin repetir `beforeSend`. (Por el contrario, antes de `addAppMention`, se conserva estrictamente `sendButton() === button` como exige la invariante de autorización previa a `mention`.)
   - `settleMention()` no comprobaba `!box.isConnected || composer() !== box`, reteniendo el intento hasta 1500 ms sobre un editor ya remontado.
3. **Detección y limpieza incompleta del chip `@mention` (`extension/chatgpt-dom.js`):**
   - `ownMentions()` y `addAppMention()` solo consultaban `[app-mention-path="..."]` y no `[data-prompt-link-href="..."]` (el atributo que conserva ProseMirror al redibujar el chip).
   - Al abortar `finish(false)`, `ownMentions()` solo limpiaba sobre el `box` antiguo desconectado y no sobre el `composer()` vivo si el editor se había remontado con texto + chip idénticos.
   - `captureComposerDraft` (`clear()` / `withdraw()`) y `clearPromptExact()` comparaban `editorText(box)` con chip incluido, impidiendo retirar nuestro propio borrador cuando ya llevaba el chip insertado por la extensión.
4. **Bloqueo en reintento y diagnóstico (`extension/content.js`, `src/main/session/input.ts`):**
   - `ownResidue` y `insertPrompt(..., replace)` comparaban `CLF_DOM.composerText()` en bruto en lugar de comprobar también `CLF_DOM.composerAuthoredText()` para sustituir el residuo propio con chip (manteniendo intacta la protección si el usuario editó una sola palabra).
   - `failBrowserInput` no registraba `detail` en `RECEIPT_UNCONFIRMED` / `SEND_WITHDRAWN` / `SEND_NOT_TAKEN`, y prohibía el reintento único en `SEND_WITHDRAWN` para aperturas manuales sin branch (`entry.opening && !entry.branch`), mientras mantiene prohibido todo reintento ante `SEND_NOT_TAKEN` o `RECEIPT_UNCONFIRMED` en aperturas.

---

## 3. Cambios implementados en P0 y pruebas RED -> GREEN

### 3.1 Archivos modificados

- `extension/chatgpt-dom.js`:
  - Helpers `SAFE_MENTION_PATH`, `mentionNodes(root, path)` (`[app-mention-path]` y `[data-prompt-link-href]`) y `editorTextWithoutMention(node, path)`.
  - `captureComposerDraft`: método `mention(path)` para que `same()`, `rebind()`, `clear()` y `withdraw()` reconozcan y limpien nuestro chip propio tras remontaje sin tocar borradores ajenos o editados.
  - `clearPromptExact(value, mentionPath)`: acepta comparación sin nuestro chip propio antes de limpiar.
  - `send()`: nuevos callbacks `onClick` (solo al instante de ejecutar `control.click()`) y `onMentionAdded(path)`; `settleMention` sale de inmediato si `!box.isConnected || composer() !== box`; `finish(false)` limpia el chip en `composer()` vivo si el texto coincide sin ediciones y `priorMentions.size === 0`; tras `addAppMention` (`resumed === true`), si el botón Send está momentáneamente deshabilitado, espera reactivación vía `postAuthReady` dentro de `acceptanceTimeoutMs` sin re-autorizar `beforeSend`.
- `extension/content.js`:
  - `sendSubmittedText`: reenvía `onClick` y `onMentionAdded`.
  - `acceptDesktopInput`: elimina `sendAttempted = true` de `beforeSend` y lo asigna únicamente en `onClick`; registra `mentionAddedPath` + `draft.mention(path)` en `onMentionAdded`; reconoce `ownResidue` también vía `composerAuthoredText()` para reemplazar residuo propio con chip (y para `composerUnchanged` en `SEND_NOT_TAKEN`); reenvía `withdrawReason` como `detail` en todos los `fail(...)`; usa `await draft.clear() || draft.withdraw()` al retirar.
- `src/main/session/input.ts`:
  - `failBrowserInput`: registra `detail` acotado en logs de `RECEIPT_UNCONFIRMED`, `SEND_WITHDRAWN` y `SEND_NOT_TAKEN`; permite un único reintento (`notTakenRetries === 0`) en `SEND_WITHDRAWN` para aperturas manuales no-branch (`!entry.opening || (error === SEND_WITHDRAWN && !entry.branch)`), manteniendo estricto bloqueo de reintentos si hubo clic (`SEND_NOT_TAKEN` / `RECEIPT_UNCONFIRMED`).

### 3.2 Evidencia de pruebas RED -> GREEN

| Archivo | Nuevas pruebas añadidas | Resultado RED (antes del fix) | Resultado GREEN (tras el fix) |
| --- | --- | --- | --- |
| `test/chatgpt-dom-input.test.ts` | 4 tests (`aborts send-not-ready without firing onClick...`, `waits for a transiently disabled Send control after mention settle...`, `does not fire onClick and removes a redrawn data-prompt-link-href chip...`, `withdraws exact app text plus own mention chip across a remount...`) | 3 FAIL directos + 1 timeout 30s (`settleMention` colgado en editor remontado) | **222 / 222 PASS** (archivo completo) |
| `test/content-script.test.ts` | 5 casos (`withdraws an authorized cold-tab send...`, `still reports an unconfirmed send...` [control negativo anti-duplicado], `recognizes a stuck own residue carrying a Core mention chip...` `edited=false/true`, `clears exact draft + Core mention chip...`) | 3 FAIL esperados + 1 control negativo PASS | **1069 / 1069 PASS** (archivo completo) |
| `test/session-input.test.ts` | 1 test (`retries a manual New Chat opening once after withdrawn-before-click, and still refuses to retry clicked or unconfirmed sends`) | 1 FAIL esperado (`state: 'failed'`) | **281 / 281 PASS** (archivo completo) |

**Comprobaciones conjuntas tras la edición final P0:**
- `npx vitest run test/chatgpt-dom-input.test.ts test/session-input.test.ts test/opening-input.test.ts test/extension.test.ts test/bridge.test.ts test/input-delivery-integration.test.ts test/renderer-i18n-source.test.ts` -> **7 archivos, 2092 / 2092 PASS** (exit 0).
- `npx vitest run test/content-script.test.ts` -> **1 archivo, 1069 / 1069 PASS** (exit 0).
- `npm run typecheck` -> **EXIT 0**.
- `git diff --check` -> **EXIT 0**.
- `node scripts/generate-ecc-install-resources.mjs --check` -> **EXIT 0** (`Verified 8 CoS workflows, /ecc-all and 25 vetted ECC Skills; SHA manifest OK`).
- **Pendiente para cierre total de P0:** Prueba real en frío en Chrome + ChatGPT Web (chat existente y New Chat) con el paquete/extensión reconstruidos.

---

## 4. Auditoría upstream oficial (corte real 19/11/2026)

Fuente consultada: `https://github.com/totec448-spec/chat-on-steroids`.
- **Release estable:** `v2.1.53` (`dac3387f6109aa1a62ab9228798d8da6594212af`, publicada 2026-11-13).
- **Canary:** `canary` apuntando a `4d16de787ea9` (2026-11-17) — **no estable**.
- **`upstream/main` HEAD:** `4d16de787ea9e79bbf880329ca0d5518ecf6213d` (22 PRs fusionados / 110 commits / 84 archivos sobre `v2.1.53`).
- **ECC (`affaan-m/ECC`):** Última release estable sigue siendo `v2.2.3` (2026-10-01); se mantiene fijado por SHA.

### 4.1 Estado de los 22 merges en `v2.1.53..upstream/main` frente al árbol local

De los 22 PRs fusionados en `upstream/main` tras `v2.1.53`:
- **Ya portado:** `#2182` (workers CoS vs subagents nativos en `src/main/mcp/tools-core.ts`).
- **Parcial / solapamiento previo (`v2.1.53` vs `upstream/main`):** `#2215` (cierre sobre interim notes en `bridge.ts`/`input.ts`/`store.ts`), `#2196`, `#2186`, `#2169`, `#2181` (coinciden solo líneas compartidas en pruebas o `AGENTS.md`; la implementación principal nueva de estos 21 merges aún **no** está aplicada en el árbol sucio del fork).
- **Pendientes completos de evaluación/port en P2:**
  - Alta prioridad (estabilidad / entregas / wake / MCP / cuota): `#2209` + `#2210` (activity wake coalescido app+extensión), `#2206` (reconexión MCP remoto), `#2215` (completar final sobre interim), `#2199` + `#2176` (cuota 192 MiB por sesión y dedupe de avisos), `#2165` (retención de adjuntos en drafts vivos), `#2196` (cierre de turnos con imágenes anidadas), `#2191` (revival worker tras fin tool-only), `#2194` (rotación automática no es steer), `#2195` + `#2193` + `#2189` (recuperación Goal/Loop/Compact & Resume desde resumen guardado), `#2142` + `#2173` (verificación de modelo/esfuerzo tras cerrar picker y guardia contra Enter drift), `#2190` + `#2185` (residuo en Projects y chip de mención), `#2186` (ubicación streaming steered).
  - UI / rendimiento / funcionalidades grandes (revisar conflictos con personalizaciones): `#2203` (actualización incremental rápida de sesiones), `#2181` (`chat-edits.ts` y panel Review — 30 archivos, revisar temas/i18n), `#2169` (división de Settings/Agents en 5 subpáginas — 34 archivos, alto solapamiento con `index.html`, `main.ts`, `settings.css` y las 9 apariencias).

### 4.2 Triage de los 21 PRs abiertos (consulta real 19/11/2026)

| PR | Estado | Autor | Base <- Head | Mergeable | Tamaño | CI / Checks | Comentarios / Reviews | Dependencias / Conflictos / Impacto fork | Veredicto P2 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **#2218** | OPEN | Neinndall | `main <- fix/fiber-settled-turn-close` | `clean` (`true`) | +263/-14 (2f) | **19/19 PASS** | 3c / 5rc | Cierra turnos Fiber asentados sin match DOM vivo (`content.js`); directamente ligado al gap `continued-final-completion`. Riesgo bajo si respeta identidad de turno. | **Tier 1 — Integrar en P2** |
| **#2217** | OPEN | Neinndall | `main <- fix/pending-input-duplication` | `clean` (`true`) | +512/-26 (7f) | **19/19 PASS** | 6c / 67rc | Retira burbujas pendientes cuando llega el eco de la extensión; evita duplicados visuales al enviar. Revisar 67 comentarios y no perder mensajes reales del usuario. | **Tier 1 — Integrar tras revisar** |
| **#2216** | OPEN | Neinndall | `main <- fix/discarded-streaming-messages` | `clean` (`true`) | +1266/-27 (13f) | **19/19 PASS** | 4c / 20rc | Retracta streaming parcial descartado por ChatGPT ausente de turnos completos; validar no borrar respuestas válidas/steer. Relacionado con cronología 2.1.53. | **Tier 1 — Integrar tras revisar** |
| **#2187** | OPEN | Neinndall | `main <- feat/steer-timeline-feedback` | `clean` (`true`) | +341/-35 (15f) | 27 PASS, 1 cancelled (`Fail-first`) | 5c / 2rc | Conserva duración pre-steer y marca turnos steered en timeline; revisar CSS/i18n en 12 locales + temas. | **Tier 1 — Integrar en P2** |
| **#2200** | OPEN | Neinndall | `main <- feat/free-storage-dialog` | `clean` (`true`) | +1201/-136 (24f) | **19/19 PASS** | 4c / 30rc | Desglose de almacenamiento por chat y limpieza con confirmación; **depende de #2199 (ya merged en `main`)**. No borrar adjuntos activos; adaptar i18n/CSS temas. | **Tier 1 (después de #2199)** |
| **#2221** | DRAFT | lavalava45 | `main <- feat/managed-skills-controls-20261119` | `clean` (`true`) | +559/-9 (24f) | 19 PASS, 2 cancelled (`Fail-first`) | 0c / 0rc | Pausar/activar y revelar origen de Skills gestionadas en tarjetas; verificar preservación de 25 Skills ECC v2.2.3, 8 workflows y límite 128 Skills. | **Tier 2 — Evaluar tras revisar ECC/i18n** |
| **#2220** | DRAFT | lavalava45 | `main <- feat/github-skills-optional-pat-20261119` | `clean` (`true`) | +476/-25 (23f) | **21/21 PASS** | 0c / 0rc | PAT opcional de GitHub en almacenamiento seguro para importar Skills sin tope 60 req/h; validar `safeStorage`/redacción de secretos e i18n. | **Tier 2 — Candidato seguro tras audit seguridad** |
| **#2219** | DRAFT | lavalava45 | `main <- fix/github-skills-large-packages-20261119` | `unstable` (`true`) | +372/-27 (17f) | **CodeQL: failure**, 20 PASS | 0c / 1rc | Importa paquetes GitHub grandes/anidados sin tope 40 archivos; bloqueado actualmente por alerta CodeQL — corregir alerta antes de portar. | **Tier 2 — Solo tras resolver CodeQL** |
| **#2188** | DRAFT | Neinndall | `main <- feat/sync-manual-chat-title` | `clean` (`true`) | +1487/-44 (33f) | **18/18 PASS** | 5c / 0rc | Sincroniza títulos manuales con ChatGPT Web y Compact & Resume; verificar cruce de PC/sesión y no pisar título ajeno. | **Tier 2 — Evaluar con pruebas de ownership** |
| **#2202** | DRAFT | Inmerson | `main <- fix/unattributed-mcp-tool-output` | `clean` (`true`) | +83/-10 (5f) | 20 PASS, `PR checklist: failure`, `Fail-first: cancelled` | 2c / 1rc | Une bloques `text` en llamadas MCP no atribuidas para clientes de un bloque; verificar que no mezcle owners ni filtre secretos. | **Tier 2 — Evaluar alcance MCP** |
| **#2183** | DRAFT | debxylen | `main <- fix/preserve-temporary-chats` | `unstable` (`true`) | +29/-0 (3f) | 18 PASS, `PR checklist: failure` | 6c / 2rc | Evita recargar Temporary Chats (`temporary-chat=true`); **ya portado localmente en 2.1.61** (`extension/background.js`). Contrastar diferencias de test sin duplicar. | **Ya cubierto localmente (reconciliar tests)** |
| **#2170** | DRAFT | Atheer-AS | `main <- fix/ui-check-failure-sentinel` | `unstable` (`true`) | +66/-4 (3f) | 21 PASS, `PR checklist: failure` | 8c / 1rc | Marcadores partidos entre chunks en runner UI; **ya portado localmente en 2.1.60** (`scripts/ui-check-process.mjs`). | **Ya cubierto localmente (reconciliar diff)** |
| **#2180** | DRAFT | MassZERO | `main <- feat/global-skills-manager-2026-11-13` | `dirty` (`false`) | +1389/-83 (25f) | **Múltiples fallos CI** (Windows/Linux/macOS/checklist) | 7c / 23rc | Gestionar Skills globales desde la página Skills; **conflictos + fallos CI + riesgo destructivo** sobre Skills globales ECC/usuario y `src/shared/ecc-skills.ts`. | **Tier 3 — Aplazar; no tocar Skills globales sin hardening** |
| **#2205** | DRAFT | Neinndall | `main <- perf/wake-activity-push` | `dirty` (`false`) | +955/-44 (12f) | 19/19 PASS (pero conflicto `dirty`) | 4c / 20rc | Supersedido parcialmente por `#2209` + `#2210` ya fusionados en `main`; no duplicar señales `/wake`. | **Tier 3 — Reemplazado por #2209/#2210** |
| **#2211** | DRAFT | kjm0202 | `main <- feat/macos-tray-icon-toggle` | `unstable` (`true`) | +215/-16 (24f) | 18 PASS, `PR checklist: failure` | 3c / 6rc | Opción tray icon exclusiva de macOS; plataforma objetivo del fork es Windows x64. | **Tier 3 — Excluir (no objetivo Windows x64)** |
| **#2094** | DRAFT | scuan2 | `main <- feature/standalone-task-badge` | `unstable` (`true`) | +875/-66 (32f) | sin check-runs | 9c / 10rc | Badge flotante arrastrable sin mascota; toca 32 archivos UI sin validar accesibilidad sobre las 9 apariencias ni check-runs recientes. | **Tier 3 — Aplazar salvo solicitud explícita** |
| **#2156** | DRAFT | Atheer-AS | `main <- feat/arabic-i18n-rtl` | `dirty` (`false`) | +6858/-58 (50f) | sin check-runs | 15c / 12rc | Soporte idioma árabe + RTL completo (50 archivos, CSS/iconos/extensión); conflicto `dirty`, rompe cobertura visual de 9 apariencias y 12 catálogos sin QA RTL dedicado. | **Tier 3 — Aplazar (rama aparte si se solicita)** |
| **#2213** | DRAFT | Inmerson | `main <- feat/mcp-client-identity` | `dirty` (`false`) | +15485/-3620 (103f) | 17 PASS, 2 macOS cancelled | 6c / 40rc | Gemini Web companion + Remote MCP paralelo + catálogo + identidad cross-provider (103 archivos, conflicto `dirty`); riesgo arquitectónico/seguridad muy alto para release estable. | **Tier 3 — Aplazar / solo rama aislada** |
| **#2192** | DRAFT | 27mfp | `main <- docs/intelligent-ui-proposal` | `clean` (`true`) | +287/-0 (6f) | 21/21 PASS | 2c / 0rc | Propuesta documental para espejar UI rica de ChatGPT; no implementa renderer seguro ni sandbox. | **Tier 3 — Solo propuesta** |
| **#2129** | DRAFT | atsu6 | `main <- codex/chat-view-refresh-proposal` | `clean` (`true`) | +96/-0 (1f) | 4/4 PASS | 3c / 0rc | Propuesta documental para refrescar vista de un chat desde pestaña existente. | **Tier 3 — Solo propuesta** |
| **#2122** | DRAFT | atsu6 | `main <- codex/chat-outputs-proposal` | `unstable` (`true`) | +116/-0 (2f) | 16 PASS, 3 macOS cancelled | 5c / 0rc | Propuesta documental de dock Outputs por chat. | **Tier 3 — Solo propuesta** |

### 4.3 Issues abiertos en upstream (11)

- `#2222` (19/11, nuevo respecto al corte del 18/11): Chrome chat reconocido por Companion pero ausente en búsqueda nativa de CoS (v2.1.53).
- `#2212`: Maintainer digest semana 2026-11-16.
- `#2204`: Problema de conexión de túnel.
- `#2198`: Cuota 192 MiB por sesión mostrada como mensaje global (fix en `#2199` + UI en `#2200`).
- `#2184`: Compact & Resume automático en fase de escritura sin brief tras 3 recogidas (`v2.1.53`).
- `#2177` y `#2172`: Identidad cross-PC, paridad de transcripción en chats largos y diferencia entre subagentes nativos y chats de workers CoS.
- `#2159`: Compact & Resume bloqueado en "Open new chat".
- `#2085`: GPT-6 High mostrado como Medium durante Loop largo (fixes parciales `#2142` y `#2173`).
- `#1721`: Listado de 82 propuestas del fork; `#482`: Roadmap general.

### 4.4 Progreso de integración P2 (Fases 2A, 2B-1 y 2B-2)

- **Fase 2A (`#2166`, `#2154`, `#2155`, `#2186`, `#2196`, `#2215`, `#2218`, `#2216`, `#2217`, `#2187`, `#2203`)**:
  - `npm run typecheck`, `git diff --check` y `node scripts/generate-ecc-install-resources.mjs --check` -> **EXIT 0**.
  - Batería Vitest de 20 archivos -> **20 passed (20)**, **3307 passed (3307)**.
- **Fase 2B-1 (`#2191`, `#2194`, `#2176`, `#2185`, `#2190`, `#2142`, `#2173`)**:
  - Subconjunto de 7 archivos (`fiber`, `shell-compat`, `bridge`, `session-input`, `image-storage`, `chatgpt-dom-input`, `model-picker-state`) -> **7 passed (7)**, **1770 passed (1770)** (y `test/content-script.test.ts` verificado en la puerta 2B-2).
- **Fase 2B-2 (`#2206`, `#2165`, `#2189`, `#2193`, `#2195`, `#2199`)**:
  - `npm run typecheck`, `git diff --check` y `node scripts/generate-ecc-install-resources.mjs --check` -> **EXIT 0**.
  - Puerta Vitest de 10 archivos -> **10 passed (10)**, **2806 passed | 5 skipped (2811)** en `298.31s` (`test/ecc-install-resources.test.ts` 4, `test/image-storage.test.ts` 16, `test/renderer-i18n-source.test.ts` 12, `test/image-recording.test.ts` 3, `test/ipc.test.ts` 232 | 4 skipped env-gated, `test/plugins-manager.test.ts` 100 | 1 skipped env-gated, `test/extension.test.ts` 384, `test/bridge.test.ts` 853, `test/content-script.test.ts` 1097 incluyendo `#2191`, `#2195` y pruebas P0, `test/renderer-timeline.part1.test.ts` 110 incluyendo `#2165` y `#2199`).
  - Preservadas íntegramente las 9 apariencias, dictado Windows, 12 catálogos de idioma y ECC v2.2.3 (`Verified 8 CoS workflows, /ecc-all and 25 vetted ECC Skills; SHA manifest OK`).
  - **Pendiente para cierre total de P0:** Verificación real en frío en Chrome + ChatGPT Web en Fase 3 tras compilar el RC.
- **Fase 2B-3A (`#2209`, `#2210`, `#2181`, PR abierto `#2200`, PR draft `#2202`)**:
  - `npm run typecheck`, `git diff --check` y `node scripts/generate-ecc-install-resources.mjs --check` -> **EXIT 0**.
  - Puerta Vitest de 15 archivos -> **15 passed (15)**, **2987 passed | 10 skipped (2997)** en `200.08s` (`test/browser-wake.test.ts` 11, `test/recording-storage-cleanup.test.ts` 12, `test/renderer-i18n-source.test.ts` 12, `test/ecc-install-resources.test.ts` 4, `test/plugins-surface.test.ts` 9, `test/chat-edits.test.ts` 8, `test/image-storage-ui.test.ts` 8, `test/renderer-file-panel.test.ts` 61, `test/code-mode-mcp.test.ts` 21, `test/ipc.test.ts` 234 | 4 skipped env-gated, `test/extension.test.ts` 387, `test/mcp.test.ts` 226 | 6 skipped env-gated, `test/provisional-attribution.test.ts` 48, `test/bridge.test.ts` 856, `test/content-script.test.ts` 1100 incluyendo `clf-activity-wake`).
  - Integración completa de `src/renderer/locales/*.json` (+17 claves por idioma combinando `#2181` y `#2200`, respetando todas las claves del fork).
  - **Pendiente para cierre total de P0:** Verificación real en frío en Chrome + ChatGPT Web en Fase 3 tras compilar el RC.
- **Fase 2B-3B (`#2169`, PRs draft `#2219` + fix CodeQL `js/path-injection`, `#2220`, `#2221`, locales +51/idioma, paridad local `#2183`/`#2170`, aplazamiento `#2188`)**:
  - `npm run typecheck`, `git diff --check` y `node scripts/generate-ecc-install-resources.mjs --check` (`Verified 8 CoS workflows, /ecc-all and 25 vetted ECC Skills; SHA manifest OK`) -> **EXIT 0**.
  - `test/skills-library-renderer.test.ts` ajustado en expectativa de `listManagedSkills` (`4` → `3` llamadas tras verificar flujo real en `src/renderer/skills-library.ts`).
  - Puerta Vitest de 15 archivos tras el ajuste final -> **15 passed (15)**, **757 passed | 4 skipped (761)** en `262.05s` (`test/settings-tabs.test.ts` 2, `test/renderer-layout.test.ts` 60, `test/renderer-state.part1.test.ts` 69, `test/renderer-state.part3.test.ts` 80, `test/renderer-timeline.part5.test.ts` 149, `test/skill-github.test.ts` 28, `test/skills.test.ts` 25, `test/skill-library.test.ts` 13, `test/skills-library-renderer.test.ts` 6, `test/auto-skill-routing.test.ts` 21, `test/settings-backup.test.ts` 34, `test/ipc.test.ts` 237 | 4 skipped env-gated, `test/renderer-i18n-source.test.ts` 12, `test/ecc-install-resources.test.ts` 4, `test/ui-check-process.test.ts` 21).
  - Preservadas íntegramente las 9 apariencias del fork, ECC v2.2.3, pestañas `ecc`/`scheduled`, aserción de overflow horizontal en `scripts/verify-settings-layout.cjs`, 12 locales (+51 claves/idioma) y guardas existentes.

---

## 5. Siguiente paso (revisión de plan para P2 / P3)

1. Seleccionar con precisión qué commits de `v2.1.53..upstream/main` (empezando por `#2209`+`#2210`, `#2206`, `#2215`, `#2199`, `#2196`, `#2195`, `#2193`, `#2191`, `#2194`, `#2165`, `#2176`, `#2142`, `#2173`, `#2190`, `#2189`, `#2185`, `#2186`) y qué PRs abiertos Tier 1 (`#2218`, `#2217`, `#2216`, `#2187`, `#2200`) / Tier 2 (`#2220`, `#2221`, `#2219` si se corrige CodeQL, `#2188`, `#2202`) se integran en la nueva versión candidata `>2.1.61`.
2. Reconciliar compatibilidad de `test/continued-final-completion.test.ts` y pruebas Goal/Settings sin sobrescribir las 9 apariencias (`src/shared/appearance.ts`), dictado Windows, 12 locales, ECC v2.2.3 (`src/shared/ecc-skills.ts`) ni el actualizador del fork.
3. Incrementar versión a `2.1.62` (o designada), ejecutar `npm run verify` + UI checks + `npm run dist:x64`, recalcular hashes y realizar verificación real de primer envío en ChatGPT Web sin tocar la carpeta histórica previa ni procesos en ejecución.

---

## 6. Fase 3 — Release Candidate `2.1.62` (19/11/2026)

### 6.1 Versionado y artefactos generados

- **Versión de aplicación y extensión:** `2.1.62` (`package.json`, `package-lock.json`, `src/main/version.ts`, `extension/manifest.json`, `.github/workflows/publish.yml`, `test/packaging.test.ts`).
- **Protocolos de extensión:** `BRIDGE_PROTOCOL = 15`, **`RECORDER_VERSION` / `PAGE_RECORDER_VERSION` incrementado `23` → `24`** (`extension/content.js`, `extension/background.js`, `test/content-script.test.ts`, `test/desktop-input-maintenance.test.ts`, `test/extension.test.ts`) para reemplazar el content script `2.1.61` en pestañas ya abiertas al recargar o actualizar.
- **Notas y actualizador local:** entrada `'2.1.62'` en `src/renderer/whats-new.ts` (+7 claves en los 12 `src/renderer/locales/*.json`), chequeo en `scripts/verify-whats-new.cjs`, `CHANGELOG.md`, `docs/release-notes/v2.1.62.md` y script `Actualizar-CoS-ECC-Skills-Apariencias-2.1.62.cmd` (añadiendo `test/chatgpt-dom-input.test.ts` a la puerta previa al empaquetado).
- **Build empaquetado Windows x64 NSIS (`npm run dist:x64` vía `/build-only`):**
  - Instalador: `release/Chat-On-Steroids-Setup-x64.exe` (**`178.263.874` bytes**)
  - SHA-256 instalador: `CE9A1846B7BE44569D53FAA3ACA679A55A358E1FB0D866860A21E4096664951C`
  - SHA-256 `app.asar`: `84BE5D19C5DD314CAE4061F78FB64F671F813E2979EAF0F34933F295A573340C`
  - Stamp extensión (`release/win-unpacked/resources/extension/build-stamp.txt`): `821b675ba800`
  - Manifiesto de integridad: `release/CoS-2.1.62-local-build.json` (**`942` archivos fuente** verificados).
  - `scripts/smoke-packaged-runtime.mjs`: `{"version":"2.1.62","electron":"44.3.0","mcp":true,"sharp":"0.35.4","vips":"8.18.6","png":95,"pty":true,"tree":"program","desktop":null,"petFocus":true}` -> exit 0.

### 6.2 Estado exacto de verificaciones en Fase 3

- **Chequeos estáticos y de cadena de suministro:** `git diff --check`, `node scripts/generate-ecc-install-resources.mjs --check` (`Verified 8 CoS workflows, /ecc-all and 25 vetted ECC Skills; SHA manifest OK`), `npm run typecheck`, `npm run rg` (`ripgrep 15.2.0 win32-x64 checksum ok`), `npm run verify:privacy` (`4742 commits, 52 tags`) y `npm run verify:notices` (`157` paquetes + `730` fuentes nativas) -> todos **EXIT 0**.
- **Suite completa `npm run verify` + reejecuciones:**
  - En ejecución paralela completa sin límite de workers: `514 passed | 16 skipped (536)` archivos (`12.653` tests en verde).
  - Los 3 archivos pesados JSDOM que sufrieron contención (`test/renderer-state.part1.test.ts` 69, `test/renderer-state.part2.test.ts` 73, `test/renderer-timeline.part1.test.ts` 110) pasaron **`252 / 252`** al reejecutarlos aislados.
  - Tras corregir la terminología `connector` → `plugin` en `src/renderer/whats-new.ts` (+12 locales) y la firma `showTab(requested)` en `test/ecc-navigation.test.ts`, la puerta afectada de 9 archivos (`renderer-i18n`, `renderer-i18n-source`, `ecc-navigation`, `whats-new`, `packaging`, `renderer-layout`, `ecc-install-resources`, `chatgpt-dom-input`, `desktop-input-maintenance`) pasó **`9/9` archivos (`661 / 661` tests)** con `--maxWorkers=3`.
  - Durante `/build-only`: las **25 suites** ECC / aprendizaje / dictado / `whats-new` / `renderer-i18n` / `bridge` / `chatgpt-dom-input` pasaron **`1.384 / 1.384` tests** en `86.00s`.
  - `test/mcp-shutdown.test.ts` pasó **`6 / 6`**.
  - **Excepción ambiental honesta (sesión Windows bloqueada):** los archivos sin modificar `test/computer-frame-bounds.test.ts` (1 test) y `test/computer.test.ts` (11 de 24 tests de captura) fallaron en captura nativa Windows con `HELPER_ERROR ... Controlador no válido` (GDI `CopyFromScreen` sin sesión gráfica interactiva desbloqueada) y `CAPTURE_FAILED: capture dimensions exceed the pixel limit` mientras `activeWindow().window === null`. Sin cambios locales en `src/main/computer/`.
- **Pruebas reales de UI Electron (`npm run build` + `scripts/verify-ui.mjs` sobre 17 objetivos):**
  - **`13 / 17` PASS:** `verify-whats-new.cjs` (incluyendo verificación explícita de `'2.1.62'`), `verify-settings-layout.cjs`, `verify-settings-search.cjs`, `verify-settings-focus.cjs`, `verify-settings-backup.cjs`, `verify-appearance.cjs`, `verify-inline-recorded-diffs.cjs`, `verify-composer-ui.cjs`, `verify-composer-layout.cjs`, `verify-input-queue.cjs`, `verify-recovery-layout.cjs`, `verify-scheduled-list.cjs`, `verify-update-actions.cjs`.
  - **`4 / 17` TIMEOUT únicamente en redimensionado estricto offscreen Win32 (archivos sin modificar):** `verify-chat-edits.cjs` (tras renderizar `"Recorded edits in this chat"` y las 3 filas), `verify-recovery-episode.cjs`, `verify-update-readiness.cjs` y `verify-user-requests.cjs` fallaron solo en el polling `innerWidth===760` o `innerWidth<=702 && innerHeight<=461` debido al redondeo +1/+2 px de Chromium offscreen en este host (`{"requested":[700,460],"nativeContent":[701,461],"nativeWindow":[701,462],"renderer":{"innerWidth":701,"innerHeight":462}}`). Se optó por **Opción A** (mantener intactas las aserciones de viewport upstream en `scripts/verify-*.cjs`).
- **Pendiente para cierre final en navegador real (P0 en vivo):**
  - No se instaló sobre `%LOCALAPPDATA%\Programs\Chat On Steroids`, no se tocó `%APPDATA%\chat-on-steroids` ni la carpeta histórica previa, ni se alteraron procesos/túneles/remotos Git.
  - Queda pendiente en mano del usuario la **prueba real en frío sobre Chrome + ChatGPT Web** cargando `release/win-unpacked` + `release/win-unpacked/resources/extension` (o ejecutando `Actualizar-CoS-ECC-Skills-Apariencias-2.1.62.cmd /install-built` con CoS cerrado) para confirmar en vivo que el primer envío de la sesión ya no queda retenido en borrador.
