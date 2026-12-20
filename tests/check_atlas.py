"""Browser smoke test for the static portfolio. Requires Chrome, websocket-client and Pillow."""
import argparse
import base64
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.request import urlopen
from urllib.parse import urljoin
import websocket
from PIL import Image

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--url')
parser.add_argument('--flight', action='store_true')
parser.add_argument('--posters', action='store_true')
parser.add_argument('--opening-art', action='store_true')
parser.add_argument('--shots', type=Path, default=Path(tempfile.gettempdir())/'anmol-atlas-qa')
args = parser.parse_args()
args.shots.mkdir(parents=True, exist_ok=True)
if args.url and (args.posters or args.opening_art):
    parser.error('Generate poster art from the local checkout.')

class Site(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = ThreadingHTTPServer(('127.0.0.1',0),partial(Site,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
base = args.url or f'http://127.0.0.1:{server.server_port}/'
profile = tempfile.mkdtemp(prefix='atlas-browser-')
chrome = os.environ.get('CHROME_BIN') or shutil.which('google-chrome') or r'C:\Program Files\Google\Chrome\Application\chrome.exe'
browser = subprocess.Popen([chrome,'--headless=new','--no-first-run','--disable-extensions',
    '--enable-unsafe-swiftshader','--remote-debugging-port=0','--window-size=1440,900',
    '--user-data-dir='+profile,'about:blank'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
errors=[]
sequence=0

def call(method, **params):
    global sequence
    sequence+=1
    socket.send(json.dumps(dict(id=sequence,method=method,params=params)))
    while True:
        m=json.loads(socket.recv())
        if m.get('method')=='Runtime.exceptionThrown':
            details=m['params']['exceptionDetails']
            errors.append((details['text'],details.get('url'),details.get('exception',{}).get('description')))
        if m.get('method')=='Network.responseReceived':
            response=m['params']['response']
            if response['status']>=400 and response['url'].startswith(base):
                errors.append(f"{response['status']} {response['url']}")
        if m.get('id')==sequence:
            assert 'error' not in m,m
            return m['result']

def js(expression):
    r=call('Runtime.evaluate',expression=expression,awaitPromise=True,returnByValue=True)
    assert 'exceptionDetails' not in r,r
    return r['result'].get('value')

def until(condition, timeout=20):
    start=time.monotonic()
    while time.monotonic()-start<timeout:
        if js(condition):return
        time.sleep(.12)
    raise AssertionError((condition,js('[location.href,document.readyState,document.body?.innerText.slice(0,220)]')))

def visit(path, condition):
    if not path or path.startswith(('#','?')):
        path = 'atlas.html' + path
    call('Page.navigate',url=urljoin(base,path))
    until(condition)

def click(selector):
    bounds=js(f'document.querySelector({json.dumps(selector)}).getBoundingClientRect().toJSON()')
    x,y=bounds['x']+bounds['width']/2,bounds['y']+bounds['height']/2
    call('Input.dispatchMouseEvent',type='mousePressed',x=x,y=y,button='left',buttons=1,clickCount=1)
    call('Input.dispatchMouseEvent',type='mouseReleased',x=x,y=y,button='left',clickCount=1)

def screenshot(name):
    data=call('Page.captureScreenshot',format='png')['data']
    path=args.shots/(name+'.png')
    path.write_bytes(base64.b64decode(data))
    return path

ready="!!document.querySelector('.exhibit.interactive') && !document.querySelector('#arrival').open && !document.documentElement.hasAttribute('data-launch-pending')"
try:
    marker=Path(profile)/'DevToolsActivePort'
    for _ in range(120):
        if marker.exists():break
        time.sleep(.1)
    port=marker.read_text().splitlines()[0]
    tab=json.load(urlopen('http://127.0.0.1:'+port+'/json/list'))[0]
    socket=websocket.create_connection(tab['webSocketDebuggerUrl'],suppress_origin=True,timeout=40)
    call('Runtime.enable')
    call('Network.enable')
    call('Page.enable')
    call('Emulation.setDeviceMetricsOverride',width=1440,height=900,deviceScaleFactor=1,mobile=False)
    if args.flight:
        visit('index.html', "document.documentElement.dataset.sceneReady === 'true'")
        until("getComputedStyle(document.querySelector('#loader')).visibility==='hidden' && getComputedStyle(document.querySelector('#main-title')).opacity==='1'")
        first=screenshot('flight-home')
        time.sleep(.8)
        second=screenshot('flight-home-motion')
        assert first.read_bytes()!=second.read_bytes()
        js("window.scrollTo(0,document.querySelector('#about').getBoundingClientRect().top+scrollY)")
        until("document.querySelector('.about-portrait.is-rendering') && Math.abs(document.querySelector('#about').getBoundingClientRect().top)<90")
        screenshot('about-assembled')
        js("window.scrollBy(0,innerHeight*.72)")
        until("document.querySelector('#about').getBoundingClientRect().top < -innerHeight*.65")
        screenshot('about-departure')
        js('window.scrollTo(0, innerHeight * 3)')
        time.sleep(1.5)
        screenshot('flight-scroll')
        assert js("document.querySelectorAll('.mission-pass a.study-link').length===4")
        for mission in ('solution','sentinel-mission','vision-mission','cloud-mission'):
            js(f"window.scrollBy(0,document.getElementById('{mission}').getBoundingClientRect().top)")
            until(f"Math.abs(document.getElementById('{mission}').getBoundingClientRect().top)<10")
            time.sleep(.35)
            screenshot(mission)
        js("document.querySelector('#solution a.study-link').click()")
        until("!!document.querySelector('#yld.current')")
        call('Emulation.setDeviceMetricsOverride',width=390,height=844,deviceScaleFactor=1,mobile=True)
        call('Emulation.setEmulatedMedia',features=[dict(name='prefers-reduced-motion',value='reduce')])
        visit('index.html',"document.documentElement.classList.contains('flight-static')")
        js("document.querySelector('#about').scrollIntoView()")
        until("document.querySelector('.about-portrait img').naturalWidth>0")
        assert js("getComputedStyle(document.querySelector('.about-portrait img')).opacity==='1'")
        js("window.scrollTo(0,0)")
        click('[aria-controls="navbar-hamburger"]')
        assert js("document.querySelector('#navbar-hamburger').getAttribute('aria-hidden')==='false'")
        screenshot('flight-mobile')
        assert not errors,errors
        print('Verified desktop particle reveal, changing frames, scroll, project navigation and mobile reduced-motion menu.')
        raise SystemExit(0)
    if args.opening_art:
        visit('resume.html',"!!document.querySelector('.r-head')")
        data=js("""(async()=>{
          const {makeEarthPass}=await import('./earth-pass.js');
          const im=new Image();im.src='imagery/earth-blue-marble.webp';await im.decode();
          const c=document.createElement('canvas'),world=makeEarthPass(c,im);
          world.draw(2.4,.32);const encoded=c.toDataURL();world.dispose();return encoded.split(',')[1];
        })()""")
        Image.open(io.BytesIO(base64.b64decode(data))).convert('RGB').save(root/'imagery'/'orbital-dawn.webp',quality=88,method=6)
    visit('',"document.querySelector('#arrival')?.open && document.querySelector('#arrival').dataset.shot==='loading'")
    time.sleep(.30)
    screenshot('intro-loader')
    until("document.querySelector('#arrival').dataset.shot==='sunrise'")
    assert js("document.querySelector('progress').value") == 100
    time.sleep(1.45)
    screenshot('intro-sunrise')
    until("document.querySelector('#arrival').dataset.shot==='flyby' && !!document.querySelector('.flyby #instrument')")
    time.sleep(2.2)
    screenshot('intro-flyby')
    intro_intervals=js("""new Promise(resolve=>{const d=[];let last=0;function frame(t){
      if(last)d.push(t-last);last=t;if(d.length<45)requestAnimationFrame(frame);
      else {d.sort((a,b)=>a-b);resolve([d[22],d[42]])}}requestAnimationFrame(frame)})""")
    print('Flyby frame intervals (median, p95 ms)',intro_intervals,flush=True)
    until(ready)
    assert js("!!document.querySelector('.stage #instrument')")
    click('#replay-arrival')
    until("document.querySelector('#arrival').open")
    click('#skip-arrival')
    until(ready)
    if args.posters:
        # Render the same models against transparency for users in the lightweight quality tier.
        js("""document.body.replaceChildren();document.body.removeAttribute('class');
          window.plate=document.createElement('canvas');plate.style='width:900px;height:680px';document.body.append(plate);
          import('./exhibit.js').then(m=>{window.studio=m.mountExhibit(plate,()=>{});studio.pause(true);return true})""")
        for i in range(4):
            js(f'studio.select({i});studio.pause(false)')
            time.sleep(2.1)
            data=js("""new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
              resolve(plate.toDataURL('image/png').split(',')[1]);studio.pause(true)})))""")
            img=Image.open(io.BytesIO(base64.b64decode(data))).convert('RGBA')
            assert img.getchannel('A').getextrema()==(0,255),'Empty model rendering'
            img.save(root/'imagery'/f'instrument-{i+1}.webp',quality=90,method=5)
        errors.clear()
        visit('',ready)
    desktop=screenshot('desktop')
    if args.posters or args.opening_art:
        Image.open(desktop).convert('RGB').resize((1200,750)).save(root/'imagery'/'atlas-cover.jpg',quality=88)
    click('#overview')
    until("!document.querySelector('.stations').hidden")
    time.sleep(1.25)
    screenshot('orbit-map')
    for i in range(4):
        pin=js(f"document.querySelectorAll('.stations button')[{i}].getBoundingClientRect().toJSON()")
        assert pin['left']>=0 and pin['right']<=1441 and pin['top']>0, pin
    click('.stations button:nth-child(3)')
    until("document.querySelector('#fig').textContent==='03' && document.querySelector('.stations').hidden")
    time.sleep(1.5)
    click('#pause')
    click('#inspect')
    until("document.querySelector('#inspect').getAttribute('aria-pressed')==='true'")
    time.sleep(.8)
    before=call('Page.captureScreenshot',format='png')['data']
    js("document.querySelector('#instrument').focus()")
    call('Input.dispatchKeyEvent',type='keyDown',key='ArrowRight',code='ArrowRight')
    time.sleep(.5)
    after=call('Page.captureScreenshot',format='png')['data']
    assert before!=after
    click('#object-link')
    until("document.body.classList.contains('study-page') && !!document.querySelector('#visionguard.current')")
    js("document.querySelector('#scan').click();document.querySelector('#scan').click()")
    assert 'Cache hit' in js("document.querySelector('#scan-result').textContent")
    visit('resume.html?study=sentinelx#sentinelx',"!!document.querySelector('#sentinelx.current')")
    js("const s=document.querySelector('#paste-sample');s.value='hello x@example.org';s.dispatchEvent(new Event('input'))")
    assert js("document.querySelector('#redacted').textContent")=='hello [email redacted]'
    visit('resume.html?study=analyzer#analyzer',"!!document.querySelector('#analyzer.current')")
    js("document.querySelector('[data-stage=\"1\"]').click()")
    assert 'SQS' in js("document.querySelector('#job-stage').textContent")
    visit('resume.html?study=yld#yld',"!!document.querySelector('#yld.current')")
    js("document.querySelector('#bands').value='-nir';document.querySelector('#bands').dispatchEvent(new Event('change'))")
    assert js("Promise.all(Array.from(document.querySelectorAll('.tile img'),i=>i.decode())).then(()=>document.querySelector('.tile img').naturalWidth)") == 856
    js("document.querySelector('.tile').scrollIntoView({block:'center'})")
    tile=js("document.querySelector('.tile').getBoundingClientRect().toJSON()")
    for kind,fraction in [('mousePressed',.2),('mouseMoved',.76),('mouseReleased',.76)]:
        call('Input.dispatchMouseEvent',type=kind,x=tile['left']+fraction*tile['width'],y=tile['top']+.5*tile['height'],button='left',buttons=0 if kind=='mouseReleased' else 1)
    assert js("+document.querySelector('#comparison').value")==76
    until("parseFloat(getComputedStyle(document.querySelector('.project-section')).opacity)===1")
    time.sleep(.55)
    screenshot('yld')
    visit('#work',ready)
    js("window.scrollTo({top:0,behavior:'instant'})")
    metrics=js("""new Promise(resolve=>{const gaps=[];let previous=0;
      function sample(t){if(previous)gaps.push(t-previous);previous=t;if(gaps.length<100)requestAnimationFrame(sample);
        else{gaps.sort((a,b)=>a-b);resolve([gaps[49],gaps[94]])}} requestAnimationFrame(sample)})""")
    print('Desktop frame intervals (median, p95 ms)',metrics,flush=True)
    call('Emulation.setDeviceMetricsOverride',width=390,height=844,deviceScaleFactor=1,mobile=True)
    call('Emulation.setTouchEmulationEnabled',enabled=True)
    visit('',"document.querySelector('#instrument')?.hidden && !document.querySelector('.transport').hidden")
    until("document.querySelector('#arrival').open && document.querySelector('#arrival').dataset.shot==='flyby'")
    screenshot('intro-mobile')
    call('Input.dispatchKeyEvent',type='keyDown',key='Escape',code='Escape',windowsVirtualKeyCode=27)
    call('Input.dispatchKeyEvent',type='keyUp',key='Escape',code='Escape',windowsVirtualKeyCode=27)
    until("!document.querySelector('#arrival').open")
    js("document.querySelector('#next').click()")
    until("document.querySelector('.poster').naturalWidth>0 && document.querySelector('#fig').textContent==='02'")
    assert js('document.documentElement.scrollWidth<=innerWidth')
    screenshot('mobile')
    link=js("document.querySelector('#object-link').getBoundingClientRect().toJSON()")
    call('Input.dispatchTouchEvent',type='touchStart',touchPoints=[dict(x=link['x']+12,y=link['y']+10)])
    call('Input.dispatchTouchEvent',type='touchEnd',touchPoints=[])
    until("!!document.querySelector('#sentinelx.current')")
    call('Emulation.setTouchEmulationEnabled',enabled=False)
    call('Emulation.setDeviceMetricsOverride',width=1280,height=800,deviceScaleFactor=1,mobile=False)
    call('Emulation.setEmulatedMedia',features=[dict(name='prefers-reduced-motion',value='reduce')])
    visit('',"document.querySelector('#instrument')?.hidden && !document.querySelector('.transport').hidden")
    js("document.querySelector('#next').click()")
    assert js("document.querySelector('#object-link').href.includes('study=sentinelx')")
    call('Emulation.setEmulatedMedia',features=[])
    call('Page.addScriptToEvaluateOnNewDocument',source="""const originalContext=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...rest){return type==='webgl'?null:originalContext.call(this,type,...rest)}""")
    visit('?graphics-check=1#name',"!!document.querySelector('#instrument')?.hidden && !document.querySelector('.transport').hidden && document.querySelector('#fig').textContent==='01'")
    js("document.querySelector('#next').click()")
    until("document.querySelector('.poster').naturalWidth>0 && document.querySelector('#fig').textContent==='02'")
    assert not errors,errors
    print('Passed desktop orbit, project flights, keyboard controls, four case studies, imagery, mobile and reduced motion. Screenshots:',args.shots)
finally:
    browser.terminate()
    server.shutdown()
