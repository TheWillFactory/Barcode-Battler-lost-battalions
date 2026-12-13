# Moteur de contrôle des assemblages

Mesure chaque héros assemblé (raccords, couches visibles, proportions, symétrie, découpes, contours), calcule les décalages
qui corrigent les défauts et les range dans une table de placements (`rig.json` → `window.LBRig` dans `index.html`).

    npm i -g playwright            # une fois
    node qa/run.js --n=600 --cal=8000   # mesure avant, calibre, mesure après (≈ 1 min)
    python3 qa/inject.py           # intègre qa/rig.json dans index.html

Sorties : `qa/out/rapport.json` (défauts par catégorie, pires cas), `qa/out/avant_apres.png`.
Après tout changement de planches ou de règles d'assemblage : relancer les deux commandes.
