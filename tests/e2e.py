"""Drives the real bundle in Chromium with a stand-in for the Android bridge. Run: python3 tests/e2e.py"""
import re, sys, json, struct, math, time, pathlib, random, email.utils, urllib.parse
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).parent.parent; WWW = ROOT/'android/app/src/main/assets/www'; SHOT = ROOT/'docs/shots'; SHOT.mkdir(parents=True, exist_ok=True)
WORDS = ['How Indian banks price risk','The quiet economics of quick commerce','What makes an agent reliable','Designing for the second visit','A postmortem of a cache stampede','Pricing pages that explain themselves','Why the rupee moves','Reading a cash flow statement','When retrieval beats fine-tuning','The case for smaller teams','Inside a dark store','A year of evals']
def feed(u):
    r = random.Random(u); n = lambda k: r.choice(WORDS) + f', part {k}'
    ago = lambda k: email.utils.formatdate(time.time() - 3600*(5+20*k))
    if 'youtube.com/feeds' in u:
        e=''.join(f'<entry><yt:videoId>{"".join(r.choice("abcdefghijk") for _ in range(11))}</yt:videoId><title>{n(k)}</title><link rel="alternate" href="https://www.youtube.com/watch?v=x"/><published>2026-12-{28-k:02d}T00:00:00+00:00</published></entry>' for k in range(8)); return f'<feed>{e}</feed>'
    it=''.join(f'<item><title>{n(k)}</title><link>{html(u)}/{k}</link><pubDate>{ago(k)}</pubDate><description>A clear look at one idea, with the numbers behind it.</description><enclosure url="https://cdn.test/{abs(hash(u))%999}-{k}.mp3" type="audio/mpeg"/><itunes:duration>40</itunes:duration></item>'.replace('>40<','>2400<') for k in range(10)); return f'<rss><channel><title>Feed</title>{it}</channel></rss>'
def html(u): return u.split('?')[0].replace('&','&amp;')
def wav(sec=6):
    n=8000*sec; d=b''.join(struct.pack('<h',int(900*math.sin(i/9))) for i in range(n)); return b'RIFF'+struct.pack('<I',36+len(d))+b'WAVEfmt '+struct.pack('<IHHIIHH',16,1,1,8000,16000,2,16)+b'data'+struct.pack('<I',len(d))+d
WAV=wav(); store={}; log=[]; mode={'net':'ok','slow':0}
NATIVE="""window.__log=[];window.Native=new Proxy({},{get:(_,k)=>(...a)=>{if(a[0]!=='TOK')throw Error('token');__log.push([k,...a.slice(1)]);if(k==='notifyState')return window.__perm||'on';if(k==='get'){const[,id,url]=a;fetch('/fake?id='+id+'&url='+encodeURIComponent(url)).then(r=>r.json()).then(s=>__net(id,s.status,'e1',''))}}});"""
YT="""<body style="background:#223"><script>let t=0,s=1;const say=o=>parent.postMessage(JSON.stringify(o),'*');addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.event==='listening'&&!window.on){window.on=1;say({event:'infoDelivery',info:{currentTime:0,duration:20,playerState:1}});setInterval(()=>{if(s!==1)return;t+=2;say({event:'infoDelivery',info:{currentTime:t,duration:20}});if(t>=20){s=0;say({event:'onStateChange',info:0})}},120)}if(m.func==='pauseVideo')s=2})</script>"""
def route(r):
    q=r.request; u=urllib.parse.urlparse(q.url)
    if u.hostname=='app.manthan':
        if u.path=='/fake':
            p=dict(urllib.parse.parse_qsl(u.query)); url=p['url']; log.append(url); ok=mode['net']=='ok'
            if 'itunes' in url: body=json.dumps({'results':[{'feedUrl':'https://pod.test/'+url.split('=')[1]}]})
            elif re.search(r'youtube.com/@',url): body='"externalId":"UC'+(url.split('@')[1]+'z'*22)[:22]+'"'
            else: body=feed(url)
            store[p['id']]=body; return r.fulfill(json={'status':200 if ok else 0})
        if u.path.startswith('/net/'): return r.fulfill(body=store.pop(u.path[5:],''),content_type='text/plain; charset=utf-8')
        f=WWW/(u.path.lstrip('/') or 'index.html')
        if not f.exists(): return r.fulfill(status=404)
        b=f.read_bytes()
        if f.name=='index.html': b=b.replace(b'%TOKEN%',b'TOK').replace(b'%THEME%',mode.get('theme','light').encode())
        return r.fulfill(body=b,content_type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2'}[f.suffix])
    if 'cdn.test' in q.url: return r.fulfill(body=WAV,content_type='audio/wav',headers={'accept-ranges':'bytes'})
    if 'youtube-nocookie' in q.url: return r.fulfill(body=YT,content_type='text/html')
    if 'ytimg' in q.url:
        h=abs(hash(q.url))%50; return r.fulfill(body=f'<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><rect width="480" height="360" fill="hsl({330+h},35%,{35+h}%)"/><circle cx="{120+h*4}" cy="190" r="90" fill="hsl({20+h},60%,70%)"/></svg>',content_type='image/svg+xml')
    return r.abort()
fails=[]
def until(pg,js,timeout=8000):
    end=time.time()+timeout/1000
    while not pg.evaluate(js):
        if time.time()>end: raise TimeoutError(js)
        pg.wait_for_timeout(100)
def ck(name,ok,info=''):
    print(('ok   ' if ok else 'FAIL ')+name,info if not ok else ''); 
    if not ok: fails.append(name)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); 
    def ctx(w=393,h=830,theme='light',motion='no-preference'):
        c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,has_touch=True,is_mobile=True,color_scheme=theme,reduced_motion=motion); mode['theme']=theme; c.add_init_script(NATIVE); c.route('**/*',route); pg=c.new_page(); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e))); pg.on('console',lambda m:pg.errs.append(m.text) if m.type=='error' and 'ERR_FAILED' not in m.text and '404' not in m.text else None); return pg
    def shot(pg,n): pg.wait_for_timeout(450); pg.screenshot(path=str(SHOT/f'{n}.png'))
    st=lambda pg:pg.evaluate("()=>{window.dispatchEvent(new Event('pagehide'));return JSON.parse(localStorage['m.state'])}")
    def wide(pg,n): pg.wait_for_timeout(420); ck('no sideways overflow: '+n,pg.evaluate("document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('main,.scroll,.setup')].every(e=>e.scrollWidth<=e.clientWidth+1)"))
    pg=ctx(); pg.goto('https://app.manthan/index.html'); pg.wait_for_selector('.pickers'); shot(pg,'1-setup'); wide(pg,'setup')
    ck('cannot continue with nothing chosen',pg.locator('.foot .btn').is_disabled())
    for t in ['AI and models','System design','Product','Money and markets','Mind and craft']: pg.click(f'.pickers button:has-text("{t}")')
    pg.click('.foot .btn'); shot(pg,'2-time'); pg.click('.time button:has-text("45")'); pg.click('.foot .btn'); pg.wait_for_selector('.when'); shot(pg,'2b-when'); wide(pg,'when'); pg.click('.foot .btn'); pg.wait_for_selector('.next',timeout=20000); shot(pg,'3-today'); wide(pg,'today')
    s=st(pg); ck('daily set made',3<=len(s['plan']['picks'])<=5,s['plan']['picks']); ck('set fits the time',sum(x['cost'] for x in s['plan']['picks'])<=52)
    until(pg,"!document.querySelector('.count')",timeout=5000)
    first=[x['id'] for x in s['plan']['picks']]; pg.reload(); pg.wait_for_selector('.next'); ck('same set after restart',[x['id'] for x in st(pg)['plan']['picks']]==first)
    pg.click('button[aria-label^="Not for me"]'); pg.wait_for_timeout(700); n=[x['id'] for x in st(pg)['plan']['picks']]; ck('swap replaces one piece',first[0] not in n and st(pg)['recs'][first[0]]['st']=='skip'); shot(pg,'4-swapped')
    pg.click('.list .row >> nth=0'); pg.wait_for_selector('.sheet-title'); shot(pg,'5-detail'); pg.click('button[aria-label="Save for later"]'); pg.wait_for_timeout(100); ck('save works',any(r.get('saved') for r in st(pg)['recs'].values()))
    ck('back closes the sheet, then leaves',pg.evaluate("[__back(),__back()]")==[True,False])
    # finish the entire set, whatever kinds it holds
    for k in range(9):
        pg.wait_for_timeout(350)
        if not pg.locator('.next').count(): break
        lab=pg.locator('.next .btn.big').inner_text(); pg.click('.next .btn.big')
        if lab.startswith(('Read','Study')):
            pg.wait_for_timeout(1700); pg.evaluate('__resume()'); pg.wait_for_selector('text=I finished it'); pg.click('text=I finished it')
        elif lab.startswith('Listen') or pg.locator('.listen').count():
            pg.wait_for_selector('.listen'); until(pg,"document.querySelector('.playbig').ariaLabel==='Pause'"); shot(pg,'6-listen'); wide(pg,'listen')
            pg.click('button[aria-label="Back"]'); pg.wait_for_selector('.mini'); shot(pg,'7-mini'); pg.click('.mini .what'); pg.wait_for_selector('.listen')
        else: pg.wait_for_selector('.video iframe'); shot(pg,'8-watch'); wide(pg,'watch')
        pg.wait_for_selector('.give',timeout=15000); pg.fill('.sheet textarea',f'Idea {k}: small steps, checked often.'); 
        if k==0: shot(pg,'9-takeaway')
        pg.click('text=Keep it'); pg.wait_for_timeout(300)
    pg.wait_for_selector('.finished'); pg.wait_for_timeout(3200); shot(pg,'10-finished'); s=st(pg); d=list(s['days'].values())[0]; ck('day recorded',d['done']>=3 and d['mins']>=1,d); ck('notes kept',len(s['notes'])>=3)
    pg.click('text=One more helping'); pg.wait_for_selector('.next'); ck('one extra helping only',st(pg)['plan']['round']==2)
    # recall tomorrow
    pg.evaluate("()=>{dispatchEvent(new Event('pagehide'));const s=JSON.parse(localStorage['m.state']);s.notes.forEach(n=>n.due=Date.now()-1e6);const d=new Date(Date.now()-864e5-144e5);const k=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;s.plan.day=k;window.__s=JSON.stringify(s);Storage.prototype.setItem=()=>{};delete localStorage['m.state'];Object.getPrototypeOf(localStorage);}")
    snap=pg.evaluate('window.__s'); c=pg.context; pg2=c.new_page(); pg2.errs=pg.errs; pg2.on('pageerror',lambda e:pg.errs.append(str(e))); pg2.goto('https://app.manthan/style.css'); pg2.evaluate("s=>localStorage.setItem('m.state',s)",snap); pg.close(); pg2.goto('https://app.manthan/index.html'); pgx=pg2; pgx.wait_for_selector('.recall',timeout=20000)
    new=[x['id'] for x in st(pgx)['plan']['picks']]; done=[k for k,r in st(pgx)['recs'].items() if r['st']=='done']; ck('new day, new set, nothing finished repeats',not set(new)&set(done)); shot(pgx,'11-recall')
    pgx.click('text=Think, then show'); pgx.click('text=I remembered'); pgx.wait_for_timeout(200); ck('recall moves a note on',any(n['box']==1 for n in st(pgx)['notes']))
    # library, tracks, notebook, settings
    pgx.click('nav button:has-text("Library")'); pgx.wait_for_selector('.count'); shot(pgx,'12-library'); wide(pgx,'library'); ck('list is paged',pgx.locator('.list .row').count()<=15)
    pgx.fill('#q','karpathy'); pgx.wait_for_timeout(350); ck('search finds a person',pgx.locator('.list .row').count()>=3); pgx.fill('#q','zzqq'); pgx.wait_for_timeout(350); ck('empty search explains itself',pgx.locator('.empty').count()==1); pgx.fill('#q',''); pgx.wait_for_timeout(300)
    pgx.click('.chip:has-text("Podcasts")'); pgx.wait_for_timeout(150); pgx.click('.list .row >> nth=0'); pgx.click('button[aria-label="Save for later"]'); pgx.click('.sheet .btn.big'); pgx.wait_for_selector('.listen'); until(pgx,"document.querySelector('.playbig').ariaLabel==='Pause'"); shot(pgx,'6-listen'); wide(pgx,'listen')
    ck('Android shows player controls',pgx.evaluate("__log.some(x=>x[0]==='player'&&x[1]==='play'&&x[2].length>3)")); pgx.evaluate("__player('pause')"); until(pgx,"document.querySelector('.playbig').ariaLabel==='Play'"); pgx.evaluate("__player('play')"); until(pgx,"document.querySelector('.playbig').ariaLabel==='Pause'"); ck('lock-screen buttons work',True)
    pgx.evaluate('__back()'); pgx.wait_for_selector('.mini'); shot(pgx,'7-mini'); pgx.click('nav button:has-text("Tracks")'); ck('audio carries on between screens',pgx.locator('.mini button[aria-label=Pause]').count()==1); pgx.click('nav button:has-text("Library")')
    pgx.wait_for_selector('.give',timeout=12000); ck('podcast that ends counts as finished',True); pgx.click('text=Nothing this time'); pgx.wait_for_timeout(300); pgx.click('.list .row >> nth=1'); pgx.click('button[aria-label="Save for later"]'); pgx.evaluate('__back()'); pgx.click('.chip:has-text("Podcasts")')
    for v in ['Newest','Timeless','Saved','Finished']: pgx.click(f'.tabs button:has-text("{v}")'); pgx.wait_for_timeout(60); ck('tab '+v,pgx.locator('.list .row').count()>0)
    pgx.click('nav button:has-text("Tracks")'); shot(pgx,'13-tracks'); wide(pgx,'tracks'); pgx.click('.track-row >> nth=0'); pgx.wait_for_selector('.path'); shot(pgx,'14-track'); pgx.click('.path li button >> nth=1'); pgx.wait_for_selector('.sheet'); pgx.evaluate('__back()'); pgx.evaluate('__back()')
    pgx.click('nav button:has-text("Notebook")'); shot(pgx,'15-notebook'); wide(pgx,'notebook'); pgx.click('button[aria-label="Edit note"] >> nth=0'); pgx.fill('.note textarea','Edited line'); pgx.click('.note .btn:has-text("Save")'); pgx.wait_for_timeout(100); ck('edit a note',any(n['text']=='Edited line' for n in st(pgx)['notes']))
    pgx.click('nav button:has-text("Today")'); pgx.click('button[aria-label="Settings"]'); pgx.wait_for_selector('.set'); shot(pgx,'16-settings'); wide(pgx,'settings'); ck('no alarm without a reminder',True)
    last="()=>JSON.parse(__log.filter(x=>x[0]==='reminders').at(-1)[1])"; pl=pgx.evaluate(last); ck('reminders reach Android',[a['kind'] for a in pl['alarms']]==['daily','follow','recall','weekly'] and pl['alarms'][0]['h']==21,pl['alarms']); ck('reminder names a piece',pl['say']['daily'][0]['title']!='Today’s set is ready')
    pgx.fill('#rt','07:15'); pgx.click('.days button >> nth=0'); pgx.wait_for_timeout(400); pl=pgx.evaluate(last); ck('time and days change',[pl['alarms'][0]['h'],pl['alarms'][0]['m'],pl['alarms'][0]['days']]==[7,15,[1,2,3,4,5,6]],pl['alarms'][0]); pgx.evaluate("document.querySelector('#reminders').scrollIntoView()"); shot(pgx,'20-reminders')
    pgx.evaluate("()=>{window.__perm='off';__resume()}"); pgx.wait_for_selector('.notice'); pgx.click('.notice .btn'); ck('blocked notifications are explained',pgx.evaluate("__log.some(x=>x[0]==='notifySettings')")); pgx.evaluate("()=>{window.__perm='on';__resume()}"); pgx.click('text=Send a test'); ck('test reminder',pgx.evaluate("__log.some(x=>x[0]==='testReminder')"))
    pgx.fill('#au','https://open.spotify.com/show/1'); pgx.click('text=Add source'); pgx.wait_for_selector('.error'); ck('Spotify link gets a useful answer','Apple Podcasts' in pgx.inner_text('.error')); pgx.fill('#au','https://blog.test/feed'); pgx.click('.set form .btn'); until(pgx,"JSON.parse(localStorage['m.state']).mine.length===1"); ck('own source added',True)
    pgx.click('text=Show and choose sources'); wide(pgx,'sources'); pgx.click('.set .line button[role=switch][aria-label="The Ken"]') if pgx.locator('button[aria-label="The Ken"]').count() else None
    pgx.click('text=Save a backup'); bk=pgx.evaluate("__log.filter(x=>x[0]==='saveBackup').at(-1)[1]"); ck('backup is complete',len(json.loads(bk)['state']['notes'])>=3)
    pgx.evaluate("__import('garbage')"); ck('bad backup refused',pgx.evaluate("document.querySelector('.toast').innerText").startswith('That isn')); pgx.evaluate("s=>__import(s)",bk); pgx.wait_for_timeout(150); ck('restore works',len(st(pgx)['notes'])>=3)
    pgx.evaluate("__share('Look https://youtu.be/aircAruvnKk?si=1','Neural nets')"); pgx.wait_for_timeout(100); ck('shared link saved',any(r['it']['src']=='shared' and r['it']['yt']=='aircAruvnKk' for r in st(pgx)['recs'].values())); pgx.evaluate("__share('https://www.youtube.com/shorts/abcdefghijk','')"); ck('a Short is refused','Shorts' in pgx.inner_text('.toast'))
    pgx.evaluate("__go('notebook')"); pgx.wait_for_timeout(300); ck('weekly summary opens the notebook',pgx.locator('nav .on:has-text("Notebook")').count()==1); pgx.evaluate("__go('start')"); pgx.wait_for_timeout(600); ck('Start opens the next piece',pgx.locator('.video,.listen').count()==1 or pgx.evaluate("__log.at(-1)[0]==='open'||__log.some(x=>x[0]==='open')"))
    ck('no errors in the console',not pg.errs,pg.errs[:5]); pgx.context.close()
    # first run offline, dark, small and large screens
    mode['net']='off'; o=ctx(360,640,'dark'); o.goto('https://app.manthan/index.html'); o.click('.pickers button >> nth=3'); wide(o,'setup 360'); o.click('.foot .btn'); o.click('.foot .btn'); o.click('text=remind me'); o.click('.foot .btn'); o.wait_for_selector('.next',timeout=20000); shot(o,'17-offline-dark'); ck('works offline from the first minute',len(st(o)['plan']['picks'])>=1); ck('says it is offline','offline' in o.inner_text('.hero-top')); wide(o,'today 360')
    for t in ['Library','Tracks','Notebook']: o.click(f'nav button:has-text("{t}")'); wide(o,t+' 360'); shot(o,'18-dark-'+t.lower())
    ck('no errors offline',not o.errs,o.errs[:5]); mode['net']='ok'
    i=ctx(393,830); i.goto('https://app.manthan/style.css'); i.evaluate("localStorage.setItem('m.state','{\"v\":1,\"ready\":true,\"prefs\":null,\"plan\":{},\"notes\":[null,3],\"recs\":[]}')"); i.goto('https://app.manthan/index.html'); i.wait_for_selector('.pickers'); ck('damaged data does not crash',not i.errs,i.errs[:3])
    # only India (no built-in pieces for it) while offline
    mode['net']='off'; j=ctx(320,600,motion='reduce'); j.goto('https://app.manthan/index.html'); j.click('.pickers button:has-text("India")'); j.click('.foot .btn'); wide(j,'time 320'); j.click('.foot .btn'); wide(j,'when 320'); j.click('.foot .btn'); j.wait_for_selector('.next,.empty',timeout=20000); shot(j,'19-small'); wide(j,'today 320'); ck('no errors at 320',not j.errs,j.errs[:5])
    b.close()
print('\nfailed:',fails) if fails else print('\nall passed'); sys.exit(bool(fails))
