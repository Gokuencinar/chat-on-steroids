# Auditoría oficial CoS v2.1.53 e integración personalizada 2.1.61

## Fuentes y estado confirmado

- `https://github.com/totec448-spec/chat-on-steroids`, release estable `v2.1.53` publicada 2026-11-13 15:00:31 UTC; etiqueta `dac3387f6109aa1a62ab9228798d8da6594212af`.
- Comparación `v2.1.52...v2.1.53`: 138 commits y más de 100 archivos de la release. Los cambios cubren extensión multilingüe y model picker, turnos Goal/Continue, borradores y sesiones, exportaciones, vista previa de imágenes, UI y guardado SSH.
- El fork local tiene HEAD `44d369de` más numerosos cambios de trabajo para personalizaciones 2.1.60. Los archivos modificados existentes no fueron descartados ni sustituidos en masa. El nombre de versión del fork pasa a `2.1.61`.
- ECC sigue teniendo como última publicación estable `v2.2.3` según releases consultadas el mismo día; su integración de 25 Skills vetadas sigue fijada por SHA.

## Mapa de decisiones

1. **Ya presente:** `src/main/remote/sftp.ts`, `src/shared/markdown-code.ts`, `src/shared/markdown-export.ts` y otras rutas de 2.1.53 coinciden con upstream en código sin cambios adicionales de la integración. No copiar componentes idénticos. Conservar la UX mejorada de dictado, nueve apariencias y ECC de la rama personal.
2. **Integrado con pruebas:** `src/main/project-files.ts` valida firmas raster antes de `sharp` (merge upstream #2160); `extension/background.js` impide recargar Chats Temporales (#2183); descripción `agents` nombra chats separados (#2182); error NoChat indica el ordenador correcto (#2174).
3. **Goal y eliminación:** `src/main/goal.ts` cierra una carrera de persistencia durante clear/move/restore de un reply que estaba completando su rename; tres pruebas `faultGate` FAIL-before/PASS-after. `src/main/session/removal.ts`, `ipc.ts` e `input.ts` comparten un fence de borrado; dos regresiones IPC demostraron admisión indebida de input y una apertura aún no enviada antes de la corrección.
   **Extensión:** `extension/chatgpt-dom.js` restaura el Send independiente del idioma durante generación y el picker frío con reevaluación de Fiber; `extension/content.js` conserva identidad de turnos al reanudar o remontar; `extension/fiber.js` conserva finales de turnos largos. Regresiones FAIL-before/PASS-after en los tres componentes y sus tests.
4. **PR abiertos tratados como propuestas, no releases:** #2180/#2181 son drafts; #2169 afecta 34 archivos y navegación de ajustes; #2156 añade 13.º idioma y RTL; #2165 tiene conflictos de integración; #2142/#2173 requieren aceptación real del picker; #2176 reduce logs; #2122/#2129 son propuestas, y #2094 es opt-in de producto. No afirmar que todos están fusionados o resueltos.

## Seguridad y continuidad

- Comparar hechos del PR y test upstream con el árbol concreto del fork. Tests RED/VERDE antes de confirmar corrección y tests vecinos tras ella.
- El worker de Goal/IPC verificó 332/332 pruebas de Goal, 827/827 del puente, y 222 pruebas IPC correctas con cuatro omitidas. La adaptación exploratoria de `test/continued-final-completion.test.ts` de v2.1.53 detectó ocho fallos de compatibilidad de cronología/almacén; esa suite upstream temporal se retiró, **no** se considera resuelta. Otras cuatro pruebas antiguas de carrera de Goal asumían publicación optimista y no son compatibles con la serialización ya implementada; no se copiaron como pruebas estables.
- El worker de extensión verificó 218/218 pruebas `chatgpt-dom-input`, 157/157 `fiber`, 72/72 `model-picker-state` y 5/5 de recuperación de contenido enfocadas. La suite conjunta extensa de content-script/fiber/DOM se interrumpió antes de su fin y no se contabiliza como pasada; hay verificación adicional de integración aparte.
- No cerrar ni reiniciar los cuatro procesos y dos túneles observados de CoS 2.1.59. No instalar automáticamente ni publicar cambios en GitHub.
- Registrar resultados de la compilación, el SHA del instalador y las pruebas de forma independiente del contenido de una release note.
