# Modèles Design sauvegardés — interface : sauvegarder, lister, télécharger un .json, le rouvrir, supprimer.
# Contrôle aussi que le nom saisi n'est jamais interprété comme du HTML.
# Usage : python3 tests/browser/t_modeles.py dist/nomadom-designer.html
import sys, os, json, tempfile
from playwright.sync_api import sync_playwright
APP = 'file://' + os.path.abspath(sys.argv[1])
TMP = tempfile.mkdtemp(prefix='modeles-')
KEY = 'coverplus-design-modeles-v1'
fails = []
def check(c, m):
    print(('OK   ' if c else 'ÉCHEC ') + m)
    if not c: fails.append(m)

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    ctx = b.new_context(accept_downloads=True, viewport={'width': 1400, 'height': 1000})
    pg = ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    answer = {'prompt': 'Modèle test', 'confirm': True}
    def on_dialog(d):
        if d.type == 'prompt': d.accept(answer['prompt'])
        elif d.type == 'confirm': d.accept() if answer['confirm'] else d.dismiss()
        else: d.dismiss()
    pg.on('dialog', on_dialog)
    pg.goto(APP); pg.wait_for_timeout(1500)
    pg.click('#tabDesign'); pg.wait_for_timeout(2500)
    pg.evaluate("localStorage.removeItem('%s')" % KEY)
    pg.reload(); pg.wait_for_timeout(1500); pg.click('#tabDesign'); pg.wait_for_timeout(2000)

    # aménagement de départ non vide (2 éléments), pour que les contrôles de contenu aient un sens
    seed = os.path.join(TMP, 'depart.json')
    with open(seed, 'w') as f: json.dump({"version": 1, "items": [
        {"id": "i1", "type": "lit1", "name": "Lit A", "x": 0.4, "z": 0, "rot": 0, "w": 0.9, "d": 1.9, "h": 0.5, "level": 0},
        {"id": "i2", "type": "canape", "name": "Canapé B", "x": 1.2, "z": 0, "rot": 0, "w": 2.0, "d": 0.9, "h": 0.85, "level": 0}],
        "openings": [], "mezz": {"on": False, "h": 2.2, "thick": 0.15, "shape": "demi", "depth": 2.0, "angle": 140, "width": 3.0, "orient": 90}, "style": "nb"}, f)
    pg.set_input_files('#dsImport', seed); pg.wait_for_timeout(1500)
    check(pg.evaluate("window.CoverDesign.state().items.length") == 2, 'départ : aménagement de 2 éléments chargé')

    # 1. liste vide au départ
    check(pg.locator('#dsSaveModel').count() == 1, 'bouton « Sauvegarder ce modèle » présent')
    check('Aucun modèle' in pg.inner_text('#dsModeles'), 'liste vide au départ')

    # 2. sauvegarder un modèle (la miniature est facultative : pas de vue 3D = pas d'image)
    pg.click('#dsSaveModel'); pg.wait_for_timeout(2000)
    stored = pg.evaluate("JSON.parse(localStorage.getItem('%s') || 'null')" % KEY)
    check(stored and len(stored['list']) == 1 and stored['list'][0]['name'] == 'Modèle test', 'modèle enregistré sous le nom saisi')
    check(stored and 'models' not in stored['list'][0]['design'], 'fichiers 3D .glb absents du modèle')
    check('Modèle test' in pg.inner_text('#dsModeles'), 'le modèle apparaît dans la liste')
    check(stored and stored['list'][0].get('miniature') is None or str(stored['list'][0].get('miniature', '')).startswith('data:image/'), 'miniature : image valide ou absente')

    # 3. nom piégé : affiché en texte, rien d'injecté
    answer['prompt'] = 'Piège <b id="mdl-x">gras</b>'
    pg.click('#dsSaveModel'); pg.wait_for_timeout(2000)
    check(pg.evaluate("!!document.getElementById('mdl-x')") is False, 'nom piégé : aucune balise injectée')
    check('Piège <b id="mdl-x">gras</b>' in pg.inner_text('#dsModeles'), 'nom piégé : affiché tel quel')

    # 4. télécharger un modèle en .json, puis le rouvrir avec « Importer »
    with pg.expect_download() as dl_info:
        pg.locator('[data-mdl-dl]').first.click()
    dl = dl_info.value
    path = os.path.join(TMP, dl.suggested_filename); dl.save_as(path)
    with open(path, encoding='utf-8') as f: data = json.load(f)
    check(data.get('version') == 1 and data.get('modele', {}).get('nom') in ('Modèle test', 'Piège <b id="mdl-x">gras</b>'), 'fichier .json : version 1 et nom du modèle')
    check(dl.suggested_filename.startswith('modele-') and dl.suggested_filename.endswith('.json'), 'nom du fichier : modele-….json (' + dl.suggested_filename + ')')
    items_before = pg.evaluate("window.CoverDesign.state().items.length")
    pg.set_input_files('#dsImport', path); pg.wait_for_timeout(1500)
    items_after = pg.evaluate("window.CoverDesign.state().items.length")
    check(items_after == items_before, 'réouverture du fichier : aménagement identique (' + str(items_after) + ' éléments)')

    # 5. supprimer : demande de confirmation, puis le modèle disparaît (les fichiers déjà téléchargés restent)
    answer['confirm'] = False
    pg.locator('[data-mdl-del]').first.click(); pg.wait_for_timeout(800)
    n_refus = pg.evaluate("JSON.parse(localStorage.getItem('%s')).list.length" % KEY)
    check(n_refus == 2, 'suppression annulée : aucun modèle retiré')
    answer['confirm'] = True
    pg.locator('[data-mdl-del]').first.click(); pg.wait_for_timeout(800)
    n_ok = pg.evaluate("JSON.parse(localStorage.getItem('%s')).list.length" % KEY)
    check(n_ok == 1, 'suppression confirmée : un modèle retiré (' + str(n_ok) + ' restant)')

    # 6. rechargement : la liste est retrouvée
    pg.reload(); pg.wait_for_timeout(1500); pg.click('#tabDesign'); pg.wait_for_timeout(2000)
    check(pg.locator('[data-mdl-dl]').count() == 1, 'après rechargement : la liste est retrouvée')

    check(not errs, 'aucune erreur JavaScript' + ('' if not errs else ' (' + '; '.join(errs[:3]) + ')'))
    b.close()

print('RÉSULTAT : ' + ('OK' if not fails else 'ÉCHEC (' + str(len(fails)) + ')'))
sys.exit(0 if not fails else 1)
