#!/usr/bin/env python3
"""Intègre qa/rig.json dans index.html (table de placements LBRig). Idempotent."""
import json, re, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
html = (root / 'index.html').read_text(encoding='utf-8')
rig = json.loads((root / 'qa' / 'rig.json').read_text())
block = '<script>/*LBRIG*/window.LBRig=' + json.dumps(rig, separators=(',', ':')) + ';/*/LBRIG*/</script>\n'
if '/*LBRIG*/' in html:
    html = re.sub(r'<script>/\*LBRIG\*/.*?/\*/LBRIG\*/</script>\n', lambda m: block, html, flags=re.S)
else:
    marker = '<script>// Généré par assets/tools/ui_slice.py'
    assert html.count(marker) == 1, 'marqueur introuvable'
    html = html.replace(marker, block + marker)
(root / 'index.html').write_text(html, encoding='utf-8')
print('LBRig intégrée :', len(rig), 'placements')
