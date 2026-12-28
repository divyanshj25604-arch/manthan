"""Frame timing on a slowed CPU (6x, roughly a budget phone). Run: python3 tests/perf.py"""
import re, pathlib
src=(pathlib.Path(__file__).parent/'e2e.py').read_text(); head,rest=src.split("with sync_playwright() as p:",1); exec(head.replace('Path(__file__)','Path(%r)'%__file__))
REC="""()=>{window.__f=[];let l=performance.now();const s=t=>{__f.push(t-l);l=t;if(window.__on)requestAnimationFrame(s)};window.__on=1;requestAnimationFrame(s)}"""
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':393,'height':830},device_scale_factor=2,has_touch=True,is_mobile=True); c.add_init_script(NATIVE); c.route('**/*',route); pg=c.new_page(); pg.goto('https://app.manthan/index.html')
    for t in ['AI and models','System design','Product','Money and markets','Mind and craft']: pg.click(f'.pickers button:has-text("{t}")')
    pg.click('.foot .btn'); pg.click('.time button:has-text("60")'); pg.click('.foot .btn'); pg.click('.foot .btn'); pg.wait_for_selector('.next',timeout=20000); pg.wait_for_timeout(1500)
    cd=c.new_cdp_session(pg); cd.send('Emulation.setCPUThrottlingRate',{'rate':6})
    def m(name,act,ms=700,shots=None):
        pg.evaluate(REC); act()
        if shots: pg.wait_for_timeout(shots[0]); pg.screenshot(path=shots[1])
        pg.wait_for_timeout(ms); f=pg.evaluate("()=>{window.__on=0;return __f.slice(2)}"); f.sort(); print(f'{name:24} median {f[len(f)//2]:5.1f} ms   95% {f[int(len(f)*.95)]:5.1f} ms   worst {f[-1]:5.1f} ms')
    m('open details',lambda:pg.click('.list .row >> nth=0')); pg.evaluate('__back()'); pg.wait_for_timeout(300)
    for t in ['Library','Tracks','Notebook','Today']: m('switch to '+t,lambda:pg.click(f'nav button:has-text("{t}")'))
    pg.click('nav button:has-text("Library")'); pg.wait_for_timeout(800); m('scroll library',lambda:pg.evaluate("()=>{const e=document.querySelector('main');let k=0;const i=setInterval(()=>{e.scrollTop+=22;if(++k>50)clearInterval(i)},14)}"),900)
    m('type a search',lambda:pg.type('#q','model',delay=60))
    pg.reload(); t=pg.evaluate("()=>new Promise(r=>{const k=()=>document.querySelector('.next')?r(performance.now()):setTimeout(k,5);k()})"); print(f'cold start to usable     {t:.0f} ms')
    b.close()
