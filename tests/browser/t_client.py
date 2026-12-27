# Vitrine (NOMAD-2026-010, 011 et 012) : parcours en 6 étapes, scène 3D (clic sur les triangles, vues, jour / nuit,
# aménagement), devis, lien de reprise, rendu 2D de secours (?vue=2d)
# Usage : python3 tests/browser/t_client.py dist/nomadom-vitrine.html
import sys, os
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
APP = 'file://' + os.path.abspath(sys.argv[1])
fails = []
def check(c, m):
    print(('OK   ' if c else 'ÉCHEC ') + m)
    if not c: fails.append(m)

def settle(pg):
    # attendre la fin des animations (caméra, apparition, jour / nuit)
    pg.wait_for_function('() => clientApp.view.kind !== "3d" || !clientApp.view.busy()', timeout=15000)

def front_face(pg):
    return pg.evaluate('() => clientApp.view.frontFace()')

def face_point(pg, idx):
    return pg.evaluate('i => clientApp.view.faceScreen(i)', idx)

# rendu 2D (secours) : centre à l'écran d'une face visible, et face la plus proche du visiteur
def face_point_2d(pg, idx):
    return pg.evaluate('''i => { const v = clientApp.view, f = v.drawn.find(d => d.idx === i && d.front); if (!f) return null;
      const r = document.getElementById('view').getBoundingClientRect(), k = r.width / document.getElementById('view').width;
      const x = (f.q[0][0] + f.q[1][0] + f.q[2][0]) / 3, y = (f.q[0][1] + f.q[1][1] + f.q[2][1]) / 3;
      return [r.left + x * k, r.top + y * k]; }''', idx)

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1300, 'height': 820})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(APP); pg.wait_for_timeout(800)
    check(pg.evaluate('() => clientApp.view.kind') == '3d', 'scène 3D (Three.js) active')
    pg.evaluate('() => clientApp.view.setAuto(false)'); settle(pg)
    visible = lambda: pg.evaluate("() => [...document.querySelectorAll('.step')].filter(s => !s.hidden).map(s => +s.dataset.step)")
    check(pg.evaluate('() => document.body.classList.contains("intro")') and pg.is_visible('#intro') and not pg.is_visible('#panel'), 'accueil : titre et gamme, panneau masqué')
    check(pg.locator('#lineup button').count() >= 5, 'accueil : gamme des tailles (%d)' % pg.locator('#lineup button').count())
    pg.click('#start'); settle(pg)
    check(pg.is_visible('#panel') and not pg.is_visible('#intro'), '« Composer mon dôme » → panneau des étapes')
    check(pg.locator('#steps button').count() == 7, '7 étapes affichées')
    check(visible() == [0] and pg.locator('input[name=purpose]').count() == 6, 'étape 1 (Usage) : 6 usages proposés')
    check(pg.is_disabled('#prev'), 'Retour désactivé à la première étape')
    pg.check('input[name=purpose][value=hebergement]'); settle(pg)
    c = pg.evaluate('() => clientApp.config')
    check(c['frequency'] == '3V' and abs(c['diameter'] - 6) < 1e-9 and c['usage'] == 'suite' and pg.evaluate('() => clientApp.view.mode') == 'int', 'usage Hébergement → 3V Ø 6 m, suite, vue par dedans')
    zones = pg.evaluate("() => [...document.querySelectorAll('#labels .tag.zone')].filter(t => !t.hidden).map(t => t.textContent)")
    check('Salle d\'eau' in zones and 'Kitchenette' in zones and 'Lit double 160' in zones, 'suite : ' + ' · '.join(zones))
    check(not pg.evaluate('() => clientApp.view.info().floorClipped'), 'suite : plancher entier')
    pg.check('input[name=purpose][value=nsp]'); settle(pg)
    check(abs(pg.evaluate('() => clientApp.config.diameter') - 6) < 1e-9, '« Je ne sais pas encore » : la taille ne change pas')
    pg.click('#steps button[data-go="1"]'); pg.click('#sizeChips button[data-d="5"]'); pg.click('#tools [data-mode=ext]'); settle(pg)
    check(pg.is_visible('#sizeChips button.on[data-d="5"]') and abs(pg.evaluate('() => clientApp.config.diameter') - 5) < 1e-9, 'pastille 5 m → Ø 5,00 m')
    info = pg.evaluate('() => clientApp.view.info()')
    check(abs(info['apexY'] - (0.3 + 2.97)) < 0.02, 'sommet du dôme à %.2f m (plateau 0,30 + hauteur 2,97)' % info['apexY'])
    check(info['camY'] > info['apexY'], 'vue extérieure d\'au-dessus du sommet')
    check(visible() == [1], 'étape 2 (Taille)')
    i0 = pg.evaluate('() => clientApp.view.info()')
    check(i0['guides'] and i0['cover'] < 0.01, 'étape Taille : cotes affichées, toile effacée (ossature visible)')
    tags = pg.evaluate("() => [...document.querySelectorAll('#labels .tag.cote')].filter(t => !t.hidden).map(t => t.textContent)")
    check('2,97 m' in tags and 'Ø 4,91 m' in tags, 'cotes : ' + ' · '.join(tags))
    pg.click('details.fine summary')
    pg.fill('#diamNum', '4.5'); pg.dispatch_event('#diamNum', 'change'); settle(pg)
    check(pg.input_value('#diamNum') == '4.50', 'diamètre 4,50 m')
    pg.click('#next'); check(visible() == [2], 'Suivant → étape 3 (Ouvertures)'); settle(pg)
    check(pg.evaluate('() => clientApp.view.info().cover') > 0.99, 'étape Ouvertures : la toile revient')
    # étape 2 : clic sur un triangle → fenêtre, nouveau clic → toile
    check(pg.inner_text('#winCount') == 'Aucune fenêtre' and not pg.is_visible('#winWarn'), 'aucune fenêtre au départ, pas d\'avertissement')
    i = front_face(pg); check(i >= 0, 'triangle visible trouvé (n° %d)' % i); pt = face_point(pg, i)
    pg.mouse.click(pt[0], pt[1]); pg.wait_for_timeout(150)
    check(pg.inner_text('#winCount').startswith('1 fenêtre'), 'clic sur un triangle → 1 fenêtre (' + pg.inner_text('#winCount') + ')')
    check(pg.is_visible('#winWarn') and 'PVC cristal' in pg.inner_text('#winWarn'), 'avertissement PVC cristal visible')
    pg.mouse.click(pt[0], pt[1]); pg.wait_for_timeout(150)
    check(pg.inner_text('#winCount') == 'Aucune fenêtre', 'nouveau clic → retour à la toile')
    pg.mouse.click(pt[0], pt[1]); pg.wait_for_timeout(150)
    pg.mouse.move(300, 400); pg.mouse.down(); pg.mouse.move(420, 380, steps=6); pg.mouse.up(); pg.wait_for_timeout(150)
    check(pg.inner_text('#winCount').startswith('1 fenêtre'), 'glisser pour tourner : pas de fenêtre ajoutée')
    j = front_face(pg); pj = face_point(pg, j); pg.mouse.click(pj[0], pj[1]); pg.wait_for_timeout(150)
    check(j != i and pg.inner_text('#winCount').startswith('2 fenêtres'), 'deuxième fenêtre après rotation')
    pg.click('#winPlus'); pg.click('#winPlus')
    check(pg.inner_text('#winCount').startswith('4 fenêtres'), 'bouton + : 2 fenêtres de plus (' + pg.inner_text('#winCount') + ')')
    pg.click('#winMinus'); pg.click('#winMinus')
    check(pg.inner_text('#winCount').startswith('2 fenêtres') and pg.evaluate('() => clientApp.config.windows.join()') == ','.join(map(str, sorted([i, j]))), 'bouton − : retire les dernières, garde les fenêtres touchées')
    # présélection au survol : le triangle visé passe en rouge, sans rien ajouter
    k = pg.evaluate('''() => { const v = clientApp.view, w = clientApp.config.windows, n = 200;
      for (let i = 0; i < n; i++) { if (w.includes(i)) continue; try { const p = v.faceScreen(i); if (v.pick(p[0], p[1]) === i) return i; } catch (e) { return -1; } } return -1; }''')
    check(k >= 0, 'triangle libre visible (n° %d)' % k)
    pk = face_point(pg, k); pg.mouse.move(pk[0], pk[1]); pg.wait_for_timeout(150)
    check(pg.evaluate('() => clientApp.view.hovered') == k, 'survol : triangle n° %d présélectionné en rouge' % k)
    check(pg.inner_text('#winCount').startswith('2 fenêtres'), 'survol seul : aucune fenêtre ajoutée')
    # type de fenêtre : châssis fixe par défaut, ouvrant au choix
    check(pg.is_checked('input[name=winType][value=fixe]') and '2 fixes, 0 ouvrante' in pg.inner_text('#winCount'), 'châssis fixe par défaut (' + pg.inner_text('#winCount') + ')')
    pg.click('.opt:has(input[name=winType][value=ouvrant])'); pg.wait_for_timeout(100)
    pg.mouse.click(pk[0], pk[1]); pg.wait_for_timeout(150)
    check(pg.evaluate('() => clientApp.config.openers.join()') == str(k) and '1 ouvrante' in pg.inner_text('#winCount'), 'type Ouvrant : clic → fenêtre ouvrante')
    check(pg.is_visible('#winOpenWarn') and 'étanchéité' in pg.inner_text('#winOpenWarn'), 'avertissement ouvrant (étanchéité 🟠, sur devis)')
    check('Supplément fenêtres ouvrantes' in pg.inner_text('#quoteTable'), 'devis : ligne ouvrant sur devis')
    pg.mouse.click(pk[0], pk[1]); pg.wait_for_timeout(150)
    check(pg.inner_text('#winCount').startswith('2 fenêtres') and pg.evaluate('() => clientApp.config.openers.length') == 0, 'clic sur la fenêtre ouvrante : retirée')
    pg.click('.opt:has(input[name=winType][value=fixe])')
    # étape 3 : entrée
    pg.click('#next'); check(visible() == [3], 'étape 4 (Entrée)')
    check(pg.locator('input[name=entry]').count() == 3, '3 entrées proposées')
    check('à chiffrer' in pg.inner_text('#entryList') and pg.locator('#entryList svg').count() == 3, 'entrées dessinées, prix « à chiffrer »')
    pg.click('.pic:has(input[value=sas])')
    # étape 4 : couleur
    pg.click('#next'); check(visible() == [4], 'étape 5 (Finition)')
    check(pg.locator('input[name=color]').count() == 5, '5 couleurs proposées (ébène, vert, écru, sable, gris)')
    pg.click('.swatch:has(input[value=gris])')
    check(pg.evaluate("() => clientApp.view.color") == '#a9aaa6', 'couleur grise appliquée au dôme 3D')
    pg.click('#prev'); check(visible() == [3] and pg.is_checked('input[name=entry][value=sas]'), 'Retour : l\'entrée choisie est gardée')
    # étape 5 : aménagement
    pg.click('#steps button[data-go="1"]'); check(visible() == [1], 'clic sur l\'étape 2 (Taille, aménagement)')
    check(pg.locator('#usageList > label:not([hidden]) input[name=usage]').count() == 6 and pg.locator('input[name=outdoor]').count() == 5, '6 aménagements intérieurs, 5 extérieurs')
    check(pg.is_hidden('#usageModel') and pg.locator('#introModels').is_hidden(), 'sans modèle de l\'atelier : ni « Celui du modèle » ni « Nos modèles »')
    n0 = pg.evaluate('() => clientApp.view.info().outside')
    pg.check('input[name=usage][value=chambre]'); settle(pg)
    check(pg.evaluate('() => clientApp.view.mode') == 'int' and pg.get_attribute('#tools [data-mode=int]', 'aria-pressed') == 'true', 'choix « Chambre » → vue « par dedans »')
    info = pg.evaluate('() => clientApp.view.info()')
    check(info['cut'] is not None and abs(info['cut'] - 1.45) < 1e-6 and info['camY'] > info['apexY'], 'par dedans : vue plongeante, parois coupées à 1,15 m du plancher')
    check(not info['floorClipped'], 'par dedans : plancher entier (jamais coupé)')
    zones = pg.evaluate("() => [...document.querySelectorAll('#labels .tag.zone')].filter(t => !t.hidden).map(t => t.textContent)")
    check('Lit double 160' in zones, 'étiquettes des meubles : ' + ' · '.join(zones))
    check(pg.evaluate('() => clientApp.view.info().inside') >= 3, 'chambre meublée (%d objets)' % pg.evaluate('() => clientApp.view.info().inside'))
    pg.click('#steps button[data-go="4"]'); pg.check('input[name=outdoor][value=brasero]'); settle(pg)
    check(pg.evaluate('() => clientApp.view.info().outside') == n0 + 1 and pg.evaluate('() => clientApp.view.mode') == 'ext', 'brasero ajouté, retour à la vue extérieure')
    pg.click('#tools [data-mode=coupe]'); settle(pg)
    check(pg.get_attribute('#tools [data-mode=coupe]', 'aria-pressed') == 'true' and not pg.evaluate('() => clientApp.view.info().floorClipped'), 'vue en coupe : plancher entier')
    pg.click('#night'); settle(pg)
    check(pg.evaluate('() => clientApp.view.info().night') > 0.99 and pg.inner_text('#night') == 'Nuit', 'passage à la nuit')
    pg.click('#night'); pg.click('#tools [data-mode=ext]'); settle(pg)
    check(pg.evaluate('() => clientApp.view.info().night') < 0.01, 'retour au jour')
    # étape 6 : montage
    pg.click('#next'); check(visible() == [5] and pg.locator('input[name=build]').count() == 3, 'étape 6 (Montage) : 3 choix')
    check('compris' in pg.inner_text('#buildList') and 'à chiffrer' in pg.inner_text('#buildList'), 'montage : kit « compris », le reste « à chiffrer »')
    # étape 7 : devis
    pg.click('#next'); check(visible() == [6], 'étape 7 (Devis)')
    check(pg.is_hidden('#next'), 'Suivant masqué à la dernière étape')
    rows = pg.locator('#quoteTable tr').count()
    check(rows == 5, 'devis : 5 postes (kit, fenêtres, entrée, couleur, montage) — ' + str(rows))
    check('Fenêtres PVC cristal × 2' in pg.inner_text('#quoteTable'), 'devis : ligne « Fenêtres PVC cristal × 2 »')
    check('à chiffrer' in pg.inner_text('#total') and '4 poste(s) à chiffrer' in pg.inner_text('#missing'), 'devis 3V Ø 4,50 m (sous 5 m au sol) : total « à chiffrer »')
    check('hors TVA' in pg.inner_text('#taxNote'), 'devis : mention « hors TVA »')
    check(pg.is_visible('#quoteWarn'), 'devis : avertissement PVC visible')
    mail = unquote(pg.get_attribute('#quote', 'href'))
    for s in ['mailto:contact.nomadom@gmail.com', 'frequence=3V', 'methode=Kruschke', 'diametre=4.50', 'fenetres=2', 'entree=sas', 'couleur=gris',
              'Aménagement intérieur envisagé : Chambre', 'Usage : Je ne sais pas encore', 'Montage : Je le monte moi-même', 'montage=kit', 'Extérieur envisagé : terrasse en bois, transats, brasero', 'Revoir ma configuration : file://']:
        check(s in mail, 'e-mail : contient « ' + s + ' »')
    # prix chiffré à une taille couverte par la grille
    pg.click('#steps button[data-go="1"]'); pg.select_option('#freq', '4V'); settle(pg); pg.click('#steps button[data-go="4"]')
    pg.click('.swatch:has(input[value=ebene])'); pg.click('#steps button[data-go="6"]')
    check(pg.inner_text('#total').startswith('à partir de 16') , '4V Ø 7 m, ébène : total « ' + pg.inner_text('#total') + ' »')
    pg.click('#steps button[data-go="1"]'); pg.select_option('#freq', '3V'); settle(pg)
    pg.fill('#diamNum', '4.5'); pg.dispatch_event('#diamNum', 'change')
    pg.evaluate('() => { [7, 20].forEach(i => clientApp.go(2) || clientApp.toggleWindow(i)); }')
    pg.click('#steps button[data-go="4"]'); pg.click('.swatch:has(input[value=gris])'); pg.click('#steps button[data-go="6"]')
    resume = pg.get_attribute('#resume', 'href')
    cfg = pg.evaluate('() => JSON.stringify(clientApp.config)')
    check('u=chambre' in resume and 'x=terrasse.transats.brasero' in resume and 'p=nsp' in resume and 'b=kit' in resume, 'lien de reprise : usage, aménagement et montage compris')
    p2 = b.new_page(viewport={'width': 1300, 'height': 820}); p2.on('pageerror', lambda e: errs.append(str(e)))
    p2.goto(resume); p2.wait_for_timeout(800)
    check(not p2.evaluate('() => document.body.classList.contains("intro")'), 'lien de reprise : accueil sauté')
    check(p2.evaluate('() => JSON.stringify(clientApp.config)') == cfg, 'lien de reprise : même configuration (' + resume.split('?')[1] + ')')
    check(p2.input_value('#diamNum') == '4.50' and p2.is_checked('input[name=color][value=gris]') and p2.is_checked('input[name=usage][value=chambre]'), 'lien de reprise : diamètre, couleur, aménagement affichés')
    pg.close(); p2.close()   # une page 3D ouverte à la fois : le conteneur n'a que 2 processeurs
    # rendu 2D de secours
    p4 = b.new_page(viewport={'width': 1300, 'height': 820}); p4.on('pageerror', lambda e: errs.append(str(e)))
    p4.goto(APP + '?vue=2d'); p4.wait_for_timeout(500)
    check(p4.evaluate('() => clientApp.view.kind') != '3d' and p4.evaluate('() => document.body.classList.contains("flat")') and not p4.is_visible('#tools'), 'secours 2D : rendu sans Three.js, boutons de vue masqués')
    top = p4.evaluate('''() => { const v = clientApp.view, d = v.dome, ys = new Map(d.points.map(p => [p._id, p.y])), yMax = Math.max(...ys.values());
      const tops = v.drawn.filter(f => d.faces[f.idx].pointIds.some(i => ys.get(i) > yMax - 1e-6)); return [tops.length, tops.filter(f => f.front).length]; }''')
    check(top[0] == 5 and top[1] == 5, 'secours 2D : les 5 triangles du sommet vus de l\'extérieur (' + str(top[1]) + '/5)')
    p4.click('#start'); p4.evaluate('() => clientApp.go(2)'); k = p4.evaluate('() => { const d = clientApp.view.drawn.filter(f => f.front); return d[d.length - 1].idx; }')
    q = face_point_2d(p4, k); p4.mouse.click(q[0], q[1]); p4.wait_for_timeout(100)
    check(p4.inner_text('#winCount').startswith('1 fenêtre'), 'secours 2D : clic sur un triangle → 1 fenêtre')
    p4.close()
    # téléphone : la page reste utilisable
    p3 = b.new_page(viewport={'width': 390, 'height': 800}); p3.on('pageerror', lambda e: errs.append(str(e)))
    p3.goto(APP); p3.wait_for_timeout(800)
    check(p3.evaluate('() => document.documentElement.scrollWidth <= 392') and p3.is_visible('#start'), 'téléphone : accueil lisible, pas de défilement horizontal')
    p3.click('#start'); p3.wait_for_timeout(300)
    check(p3.is_visible('#panel') and p3.evaluate('() => document.documentElement.scrollWidth <= 392'), 'téléphone : panneau des étapes')
    check(not errs, 'aucune erreur JavaScript' + ((' : ' + ' | '.join(errs)) if errs else ''))
    b.close()
sys.exit(1 if fails else 0)
