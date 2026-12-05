# Phase 2B — quantitative architecture selection

Start with [architecture selection and next test](../decision/architecture_selection.md) and [quantitative comparison](../calculations/architecture_comparison.md).

This folder contains the new model, numerical results, CSV sensitivities, three engineering sheets and verification evidence. All inputs that are not measured are labeled ASSUMED. Previous studies and references are preserved. No manufacturing CAD or purchase decision is made.

Reproduce from the local project root:

```sh
python3 Phase2-Architecture/phase2b/source/model.py
python3 Phase2-Architecture/phase2b/source/write_reports.py
python3 Phase2-Architecture/phase2b/source/draw_sheets.py
python3 Phase2-Architecture/phase2b/source/verify.py
```

Only new Phase 2B outputs are written. Do not run legacy study/drawing generators for this stage.
