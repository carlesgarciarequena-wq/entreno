# Entreno · tracker híbrido

Web app instalable (PWA) para seguir el plan de fuerza + running: sesión del día, peso sugerido con sobrecarga progresiva, importación de entrenos de Strong, registro de carreras y gráficos.

- Funciona sin internet y sin cuentas. Los datos se guardan solo en el móvil (IndexedDB).
- Instalar: abrir en Safari → Compartir → Añadir a pantalla de inicio.
- El plan inicial está en `data/plan.json` (formato `tracker-plan/1`).
- Tests de la lógica: `npm test` (Node 20+).
