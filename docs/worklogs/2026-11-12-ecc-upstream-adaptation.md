# ECC upstream: evaluación y adaptación para CoS y tweaks (2026-11-12)

## Alcance y fuentes

- Repositorio: https://github.com/affaan-m/ECC (licencia MIT).
- `main` observado: `d2ef2680594f9a17526a6e1a2e18b3d242c5d17b`, 2026-11-06. Comprobados commits recientes, listado de Skills, PR abiertos, issues y textos de Skills relevantes.
- PR destacados examinados: [#3882](https://github.com/affaan-m/ECC/pull/3882) (68 contribuciones, **abierto** y con CI final pendiente); [#3916](https://github.com/affaan-m/ECC/pull/3916) (invalidar contexto si cambia el intent); [#3923](https://github.com/affaan-m/ECC/pull/3923) (sesiones no deben borrarse al reinicializar); [#3925](https://github.com/affaan-m/ECC/pull/3925) (identidad de rutas Windows); [#3849](https://github.com/affaan-m/ECC/pull/3849) (redacción de secretos); [#3829](https://github.com/affaan-m/ECC/pull/3829) (Stop/continuous-learning requiere opt-in).
- Issues útiles: [#3850](https://github.com/affaan-m/ECC/issues/3850) (conciliar descripción con hechos), [#3922](https://github.com/affaan-m/ECC/issues/3922) (pérdida de sesiones), [#3924](https://github.com/affaan-m/ECC/issues/3924) (rutas Windows), [#3846](https://github.com/affaan-m/ECC/issues/3846) (claves visibles en logs), [#3845](https://github.com/affaan-m/ECC/issues/3845) y [#3844](https://github.com/affaan-m/ECC/issues/3844) (protección de settings y mensajes de seguridad), [#3802](https://github.com/affaan-m/ECC/issues/3802) (hooks Stop en Windows), [#3260](https://github.com/affaan-m/ECC/issues/3260) (learning v1 inerte).

## Decisión de integración

Conservar el paquete reproducible **ECC v2.2.3** de CoS (25 Skills originales con hash fijado + ocho workflows locales y `/ecc-all`). La rama principal tiene más Skills y propuestas de runtime, pero no se ha demostrado compatibilidad de nuevos hooks, permisos, wrappers o APIs de Claude/OpenCode con CoS. No incorporar el PR #3882 ni su conjunto de 68 cambios mientras continúa abierto y sin las verificaciones exigidas; tampoco activar observación automática o ejecutar hooks remotos.

Adoptar **solo prácticas técnicas verificables en los textos**: historial y ownership de sesiones, reconciliación de issues y evidencia de trabajo real, minimización de logs y credenciales, y matriz de aceptación específica para Theos, jailbreak, `.deb` y dispositivos físicos.

## Cambios locales

1. `src/shared/ecc-skills.ts`: reforzados `/ecc-engineering-loop`, `/ecc-test-first`, `/ecc-verification`, `/ecc-security-review` y `/ecc-context-handoff`; identificadores y número de workflows intactos.
2. `docs/ecc-all/SKILL.md`: sincronizados exactamente los cinco snapshots embebidos. La selección contextual da preferencia a `/ios-tweak-development` y, donde existan, Skills del proyecto para jailbreak, sin afirmar que las instalaciones son automáticas.
3. `resources/ecc/v2.2.3/workflows/*/SKILL.md` y `install-manifest.json`: regenerados desde fuentes canónicas, con digest actualizado. Los 25 `resources/ecc/v2.2.3/skills/*` vetados permanecen inalterados.
4. Skills globales ya instaladas en CoS: se actualizaron `/skills/ecc-engineering-loop`, `/skills/ecc-test-first`, `/skills/ecc-verification`, `/skills/ecc-security-review`, `/skills/ecc-context-handoff`, `/skills/ecc-all`, `/skills/ios-tweak-development` y `/skills/all-ios-skills`; se añadió `ios-tweak-development/references/evidence-and-handoff.md`. Sin cambios en otras Skills personales.
5. `test/ecc-install-resources.test.ts`: comprueba que los ocho workflows embebidos coinciden exactamente con sus fuentes y exige las nuevas pautas de evidencia/seguridad. La prueba de pautas falló antes de modificar las definiciones.

## Aplicación al desarrollo de tweaks

- Entender primero el proceso y ABI reales; no deducir que un selector privado es correcto porque compila.
- Validar cada escalón: lógica host → build → inspección del paquete+SHA → instalación con identidad de destino → carga en proceso → resultado físico → capacidad de recuperar/rollback.
- Para RootHide, no asimilar `iphoneos-arm64e` a un paquete rootless convencional. Para jailbreak por Wi-Fi, considerar que una regla de red puede bloquear también el canal de recuperación; no ejecutar sin una ruta independiente fiable.
- Mantener historial de pruebas de AppFirewall, JBVault y jb-p1lot sin sobrescribir sus hechos, datos o instrucciones. No se instaló ni probó ningún tweak en hardware como parte de esta auditoría.

## Comprobaciones y límites

La prueba nueva presentó una regresión **FAIL antes** de aplicar las directrices. Ver resultados finales de `vitest`, `typecheck`, `generate-ecc-install-resources --check` y del empaquetado en el informe de ejecución. Ningún PR upstream se ha fusionado ni publicado. La actualización del contenido de una Skill existente en un paquete nuevo no reemplaza un ejemplar personalizado ya instalado: la política de CoS mantiene el contenido del usuario intacto.
