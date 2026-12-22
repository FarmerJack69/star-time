"""Checks the Star Time card in headless Chrome against test-page.html (pretend Home Assistant).
Run from anywhere: python tests/card/run_card_checks.py. Needs playwright and Chrome. Saves shot-*.png here."""
import functools, http.server, json, os, pathlib, threading, urllib.parse
from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
def url(**t): return f'http://127.0.0.1:{srv.server_port}/tests/card/test-page.html?t=' + urllib.parse.quote(json.dumps(t))
CHROME = '/usr/bin/google-chrome'
done = []
layout_ok = []
def check(name, ok): done.append((name, bool(ok))); print('ok  ' if ok else 'FAIL', name)

with sync_playwright() as p:
    b = p.chromium.launch(**({'executable_path': CHROME} if os.path.exists(CHROME) else {}))
    pg = b.new_page(viewport={'width': 1080, 'height': 1920}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    def clear(): pg.evaluate("el.shadowRoot.querySelectorAll('.fb').forEach(x=>x.remove())")  # balloons catch clicks
    def hold(sel, ms=1100):
        clear(); q = pg.locator(sel).first.bounding_box()
        pg.mouse.move(q['x']+q['width']/2, q['y']+q['height']/2); pg.mouse.down(); pg.wait_for_timeout(ms); pg.mouse.up()
    def last(): return pg.evaluate('calls.at(-1)||null')
    def click(sel): clear(); pg.locator(sel).first.click(force=True)
    def grown():
        click('.gu'); [pg.click(f'[data-act=k][data-v="{c}"]') for c in '1234']; pg.click('[data-v=OK]'); pg.wait_for_timeout(300)

    pg.goto(url(poppy=14, max=5)); pg.wait_for_timeout(800)
    hold('.kid[data-k=max] .t', 200); check('a short press gives nothing', last() is None)
    hold('.kid[data-k=max] .t'); pg.wait_for_timeout(300)
    check('holding gives a star', last()['type'] == 'star_time/give_star' and last()['child'] == 'max')
    click('[data-act=undo]'); pg.wait_for_timeout(200); check('undo', last()['type'] == 'star_time/undo')
    hold('.kid[data-k=poppy] .t'); pg.wait_for_timeout(2500)
    check('reaching a reward shows the party', pg.locator('[data-act=yay]').is_visible()); click('[data-act=yay]'); pg.wait_for_timeout(300)
    click('.kid[data-k=poppy] .nx'); pg.wait_for_timeout(200); hold('[data-hold=had]'); pg.wait_for_timeout(200)
    check('reward ticked off, total unchanged', last()['type'] == 'star_time/claim' and last()['had'] and pg.evaluate("el.k.poppy.total") == 15)
    click('.kid[data-k=max] [data-act=else]'); pg.locator('#ol').fill('Lovely dancing'); hold('[data-hold=one]'); pg.wait_for_timeout(300)
    check('one-off star matches its picture', last()['emoji'] == '💃')
    click('.gu'); [pg.click(f'[data-act=k][data-v="{c}"]') for c in '9999']; pg.click('[data-v=OK]'); pg.wait_for_timeout(200)
    check('wrong PIN is checked by Star Time', any(c.get('pin') == '9999' for c in pg.evaluate('calls')))
    check('wrong PIN stays locked', pg.locator('[data-act=save]').count() == 0); click('[data-act=close]')
    grown(); check('right PIN opens Grown-ups', pg.locator('[data-act=save]').count() == 1)
    pg.locator('input[data-l="rewards.0.l"]').fill('Cinema trip')
    check('picture follows the words', pg.locator('.eb[data-v=r0]').inner_text() == '🎬')
    pg.click('.eb[data-v=r0]'); pg.locator('[data-em=r0]').fill('🦖'); pg.locator('input[data-l="rewards.0.l"]').fill('Pizza night')
    check('hand-picked picture is kept', pg.locator('.eb[data-v=r0]').inner_text() == '🦖')
    pg.click('[data-act=save]'); pg.wait_for_timeout(300); check('edits saved', last()['type'] == 'star_time/edit' and last()['op'] == 'set_lists' and last()['pass'])
    grown(); r0 = pg.evaluate("el.k.poppy.rev"); click('[data-act=tot][data-v="1"]'); pg.click('[data-act=save]'); pg.wait_for_timeout(300)
    st = [c for c in pg.evaluate('calls') if c.get('op') == 'set_total']
    check('total change sends the rev it started from', st and st[-1]['rev'] == r0 and st[-1]['total'] == 16)
    grown(); click('[data-act=tot][data-v="1"]'); pg.evaluate("moveOn('poppy')"); pg.wait_for_timeout(100); pg.click('[data-act=save]'); pg.wait_for_timeout(300)
    check('total change refused if the chart moved on', 'changed' in pg.locator('.tst').inner_text() and pg.locator('[data-act=save]').count() == 1)
    click('[data-act=shut]'); click('[data-act=shut]')
    # Every test size, both ways up, with 1 to 4 children. Buttons must be big enough, not overlap,
    # and be reachable: on screen, or the page scrolls to them.
    LAYOUT = '''() => { const r = el.shadowRoot, w = r.querySelector('.w'), out = [];
      const ts = [...r.querySelectorAll('.kid:not(.off) .t')].map(b => b.getBoundingClientRect());
      const minH = Math.min(...ts.map(b => b.height)), minW = Math.min(...ts.map(b => b.width));
      let overlap = false; ts.forEach((a, i) => ts.slice(i + 1).forEach(b => { if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlap = true; }));
      const bottom = Math.max(...ts.map(b => b.bottom)) + scrollY, right = Math.max(...ts.map(b => b.right));
      const reach = bottom <= innerHeight + 1 || document.documentElement.scrollHeight >= bottom;
      return {minH, minW, overlap, reach, right, mode: w.className, u: w.style.getPropertyValue('--u')}; }'''
    for w, h in [(1080, 1920), (1920, 1080), (800, 1280), (1280, 800), (1200, 1920), (1920, 1200), (390, 844), (844, 390)]:
        for n in (1, 2, 3, 4):
            pg.set_viewport_size({'width': w, 'height': h}); pg.goto(url(poppy=14, max=19) + f'&n={n}'); pg.wait_for_timeout(500); clear()
            L = pg.evaluate(LAYOUT); ok = L['minH'] >= 84 and L['minW'] >= 84 and not L['overlap'] and L['reach'] and L['right'] <= w + 1
            if not ok: print('   ', w, h, n, L)
            layout_ok.append(ok); pg.screenshot(path=f'{HERE}/shot-{w}x{h}-{n}.png')
    check('every size and 1 to 4 children: buttons big enough, apart and reachable', all(layout_ok))
    grown(); pg.locator('input[data-say]').fill('Pop-ee'); click('[data-act=test]'); pg.wait_for_timeout(200)
    check('Test says the spoken name, even with voice off', pg.evaluate("spoken.at(-1)") == 'Well done Pop-ee! Being kind!')
    check('a voice can be picked for this screen', pg.locator('select[data-voice] option').count() == 2)
    pg.locator('select[data-voice]').select_option('Test American'); pg.wait_for_timeout(100)
    check('voice choice is kept on this screen', pg.evaluate("localStorage.getItem('star-time-voiceName')") == '"Test American"')
    pg.click('[data-act=save]'); pg.wait_for_timeout(300)
    check('spoken name saved through Star Time', last()['op'] == 'set_say_as' and last()['say_as'] == 'Pop-ee')
    pg.evaluate("pinWait=300"); click('.gu'); [pg.click(f'[data-act=k][data-v="{c}"]') for c in '1234']; pg.click('[data-v=OK]'); pg.wait_for_timeout(200)
    check('a pause from Star Time shows how long to wait', 'Wait 300 seconds' in pg.locator('.ov').inner_text()); click('[data-act=close]')
    pg.evaluate("pinWait=0"); pg.goto(url(poppy=1, max=1)); pg.wait_for_timeout(700)
    grown(); pg.locator('input[data-np="1"]').fill('8642'); pg.locator('input[data-np="2"]').fill('8640'); click('[data-act=pin]'); pg.wait_for_timeout(200)
    check("mismatched new PINs aren't sent", last()['type'] != 'star_time/change_pin')
    pg.locator('input[data-np="2"]').fill('8642'); click('[data-act=pin]'); pg.wait_for_timeout(300)
    check('PIN changed from Grown-ups', last()['type'] == 'star_time/change_pin' and last()['new_pin'] == '8642' and pg.locator('[data-act=save]').count() == 0)
    click('.gu'); [pg.click(f'[data-act=k][data-v="{c}"]') for c in '8642']; pg.click('[data-v=OK]'); pg.wait_for_timeout(300)
    check('new PIN opens Grown-ups', pg.locator('[data-act=save]').count() == 1); click('[data-act=shut]')
    # Add a child from the card
    pg.goto(url() + '&n=0'); pg.wait_for_timeout(500)
    click('.kid [data-act=lock]'); [pg.click(f'[data-act=k][data-v="{c}"]') for c in '1234']; pg.click('[data-v=OK]'); pg.wait_for_timeout(300)
    check('no children: the PIN opens the add-a-child form', pg.locator('#kn').count() == 1 and 'first child' in pg.locator('.ov').inner_text())
    click('[data-act=kadd]'); pg.wait_for_timeout(100)
    check("a child with no name isn't sent", last()['type'] != 'star_time/add_child')
    pg.locator('#kn').fill('Rosie'); click('[data-act=kt][data-v=orange]'); click('[data-act=ka][data-v=crown]'); pg.wait_for_timeout(100)
    pg.screenshot(path=f'{HERE}/add-child.png')
    click('[data-act=kadd]'); pg.wait_for_timeout(400)
    m = pg.evaluate("calls.filter(c=>c.type==='star_time/add_child').at(-1)")
    check('add sends name, colour and crown', m and m['name'] == 'Rosie' and m['theme'] == 'orange' and m['accessory'] == 'crown')
    check('the new child shows on the card', pg.locator('.kid[data-k=rosie]').count() == 1 and pg.locator('.ov').is_hidden())
    grown(); check('Grown-ups offers to add another child', pg.locator('[data-act=nk]').count() == 1); click('[data-act=shut]')
    # Count my stars
    pg.set_viewport_size({'width': 1080, 'height': 1920}); pg.goto(url(poppy=14, max=25)); pg.wait_for_timeout(700)
    before = len(pg.evaluate('calls'))
    click('.kid[data-k=poppy] [data-act=count]'); pg.wait_for_timeout(300)
    check('tapping the jar tips out every star', pg.locator('.cn .cs').count() == 14)
    for _ in range(14):
        pg.locator('.cn .cs:not(.gone)').last.click(force=True); pg.wait_for_timeout(60)
    pg.wait_for_timeout(800)
    check('counting them back in reaches the total', pg.locator('.cnn').inner_text() == '14' and 'has 14 stars' in pg.locator('.cnt').inner_text())
    check('counting never changes the chart', len(pg.evaluate('calls')) == before)
    pg.screenshot(path=f'{HERE}/count-done.png'); click('.cn [data-act=cnx]')
    click('.kid[data-k=max] [data-act=count]'); pg.wait_for_timeout(300)
    check('over 20: big tens then ones', sorted(pg.eval_on_selector_all('.cn .cs', 'b => b.map(x => +x.dataset.v)')) == [1] * 5 + [10, 10])
    pg.screenshot(path=f'{HERE}/count-start.png')
    pg.locator('.cn .cs[data-v="1"]').first.click(force=True); pg.wait_for_timeout(100)
    check('ones wait until the tens are counted', pg.locator('.cnn').inner_text() == '0' and 'big 10s first' in pg.locator('.cnt').inner_text())
    pg.locator('.cn .cs[data-v="10"]').first.click(force=True); pg.wait_for_timeout(100)
    check('a big star counts as 10', pg.locator('.cnn').inner_text() == '10'); click('.cn [data-act=cnx]')
    # Snowy Christmas
    grown(); click('[data-act=xmas]'); pg.wait_for_timeout(200)
    check('Snowy Christmas switches on from Grown-ups', pg.evaluate("el.shadowRoot.querySelector('.w').classList.contains('xmas')") and 'Snowy Christmas on' in pg.locator('.ov').inner_text())
    click('[data-act=shut]'); pg.wait_for_timeout(300)
    check('snow, elves and Santa hats appear', pg.locator('.sn i').count() > 20 and pg.locator('.kid .elf').count() >= 1 and pg.locator('.gl i').count() > 20)
    grown(); click('[data-act=xmas]'); click('[data-act=shut]'); pg.wait_for_timeout(200)
    check('and switches off again', not pg.evaluate("el.shadowRoot.querySelector('.w').classList.contains('xmas')") and pg.locator('.kid .elf').count() == 0)
    # Calm mode
    grown(); click('[data-act=calm]'); pg.wait_for_timeout(100)
    check('calm switch stops the movement', pg.evaluate("el.hasAttribute('calm') && getComputedStyle(el.shadowRoot.querySelector('h1 span')).animationName === 'none'"))
    click('[data-act=calm]'); click('[data-act=shut]')
    pg.emulate_media(reduced_motion='reduce'); pg.evaluate("localStorage.removeItem('star-time-calm')"); pg.goto(url(poppy=1, max=1)); pg.wait_for_timeout(500)
    check("calm by default when the screen asks for less motion", pg.evaluate("el.hasAttribute('calm')")); pg.emulate_media(reduced_motion='no-preference')
    pg.set_viewport_size({'width': 1080, 'height': 1920})
    for i, look in enumerate([{'poppy': ['pink', 'crown'], 'max': ['blue', 'none']}, {'poppy': ['green', 'bow'], 'max': ['orange', 'crown']}, {'poppy': ['purple', 'none'], 'max': ['yellow', 'bow']}]):
        pg.goto(url(poppy=3, max=3) + '&look=' + urllib.parse.quote(json.dumps(look))); pg.wait_for_timeout(700); clear()
        pg.screenshot(path=f'{HERE}/look-{i}.png', clip={'x': 0, 'y': 56, 'width': 1080, 'height': 700})
    check('six colours draw without errors', not errs)
    pg.evaluate("document.fonts.load('700 20px \"Comic Relief\"')"); pg.wait_for_timeout(300)
    check('bundled font loads (no Google)', pg.evaluate("document.fonts.check('700 20px \"Comic Relief\"') && [...document.fonts].some(f=>f.family.includes('Comic Relief')&&f.status==='loaded')"))
    check('no page errors', not errs); b.close()
bad = [n for n, ok in done if not ok]
print(f'{len(done)-len(bad)}/{len(done)} passed', errs[:3])
raise SystemExit(bool(bad))
