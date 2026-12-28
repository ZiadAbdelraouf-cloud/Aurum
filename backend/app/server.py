"""Aurum local career studio API."""
import json, os, secrets, sys, time, subprocess, copy, webbrowser
from pathlib import Path
from collections import deque
from pydantic import BaseModel, ConfigDict, Field
from .coach import ROLES, GROUPS, CARDS, Coach, load_ai, MODEL

ROOT=Path(__file__).resolve().parent
PORT=int(os.getenv("STUDIO_PORT","8765"))
HOST=f"127.0.0.1:{PORT}"
BASE="http://"+HOST
TTL=1800
sessions={}
recent=deque()
engine=(None,None)
sample="I used Python and SQL to analyze customer orders. I built Excel pivot tables and weekly sales reports for the operations team."
def prune():
    now=time.monotonic()
    for key,entry in list(sessions.items()):
        if now-entry["seen"]>=TTL: sessions.pop(key,None)

def view(entry):
    c=entry.get("coach")
    if not c: return None
    return dict(**c.report(),question=c.question,topic=c.card["skill"] if c.question else None,
                count=len(c.queue),done=entry["done"],demo=entry["demo"],version=entry["version"],
                related=[{"role":r,"match":round(100*len(set(ROLES[r])&set(c.current))/len(ROLES[r]))} for r in c.jobs])

class Input(BaseModel):
    model_config=ConfigDict(extra="forbid",str_strip_whitespace=True)
class Profile(Input):
    cv:str=Field(min_length=20,max_length=30000)
    role:str=Field(min_length=1,max_length=100)
    jd:str=Field(default="",max_length=5000)
class Update(Input):
    version:str=Field(max_length=32)
class Reply(Update):
    answer:str=Field(min_length=1,max_length=2500)
class Task(Update):
    name:str=Field(max_length=500)

def check(entry,data):
    if not entry.get("coach") or data.version!=entry["version"]:
        raise HTTPException(409,"Session changed in another tab. Reload this page.")

def commit(entry,**fields):
    entry.update(**fields,version=secrets.token_hex(10))
    return view(entry)

def analyze(data:Profile,entry):
    c=Coach(*engine)
    old=entry.get("version")
    work(c.start,data.cv,data.role,data.jd)
    if entry.get("version")!=old: raise HTTPException(409,"Session changed. Try again.")
    return commit(entry,coach=c,demo=False,done=[])

def answer(data:Reply,entry):
    check(entry,data)
    c=copy.copy(entry["coach"])
    c.log=c.log.copy()
    c.warnings=c.warnings.copy()
    work(c.submit,data.answer)
    check(entry,data)
    return commit(entry,coach=c)

def toggle(data:Task,entry):
    check(entry,data)
    if data.name not in entry["coach"].report()["roadmap"]: raise HTTPException(422,"Unknown task.")
    return commit(entry,done=list(set(entry["done"])^{data.name}))

def restart(data:Update,entry):
    check(entry,data)
    c=copy.copy(entry["coach"])
    c.log=[]
    c.warnings=[]
    work(c.next_question)
    check(entry,data)
    return commit(entry,coach=c)

def clear(entry):
    return commit(entry,coach=None,done=[],demo=False)

def extract(data):
    if not data.startswith(b"%PDF-"): raise HTTPException(422,"Choose a PDF file.")
    try:
        p=subprocess.run([sys.executable,str(ROOT/"extract.py")],input=data,stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,timeout=10,check=True)
        return {"text":p.stdout.decode("utf-8")}
    except (subprocess.SubprocessError,UnicodeError):
        raise HTTPException(422,"Use a searchable, unlocked PDF of up to 10 pages and 30,000 characters, or paste text.") from None

import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from socketserver import ThreadingMixIn
from http.cookies import SimpleCookie, CookieError
from pydantic import ValidationError

lock=threading.RLock()
class HTTPException(Exception):
    def __init__(self,code,message):
        self.code,self.message=code,message

def bootstrap(cookie):
    key=cookie
    if key not in sessions:
        if len(sessions)>=64: raise HTTPException(503,"Local session limit reached.")
        key=secrets.token_urlsafe(32)
        c=Coach()
        c.start(sample,"Data Analyst")
        sessions[key]=dict(coach=c,demo=True,done=[],version=secrets.token_hex(10))
    entry=sessions[key]
    entry["seen"]=time.monotonic()
    return key,dict(roles=ROLES,groups=GROUPS,skills=list(CARDS),model=MODEL if engine[1] else None,
                    state=view(entry),sample=sample)

def work(fn,*args):
    try: return fn(*args)
    except ValueError as exc:
        msg=str(exc)
        if not msg.startswith(("Add a job","No supported","Enter a response","Paste at least")):
            msg="Unable to process this input."
        raise HTTPException(422,msg) from None

ROUTES={"/api/analyze":(Profile,analyze),"/api/answer":(Reply,answer),
        "/api/restart":(Update,restart),"/api/task":(Task,toggle)}
ASSETS={"/practice.js":("practice.js","text/javascript"),"/":("index.html","text/html; charset=utf-8"),"/style.css":("style.css","text/css"),
        "/app.js":("app.js","text/javascript"),"/mark.svg":("mark.svg","image/svg+xml")}
SECURITY={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff",
        "X-Frame-Options":"DENY","Referrer-Policy":"no-referrer","Cross-Origin-Resource-Policy":"same-origin",
        "Permissions-Policy":"camera=(), microphone=(), geolocation=()",
        "Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'"}

def verify(headers,path,post):
    if headers.get_all("Host")!=[HOST] or (path.startswith("/api/") and headers.get("Sec-Fetch-Site")=="cross-site"):
        raise HTTPException(403,"Open the app using its local address.")
    if headers.get("Transfer-Encoding") is not None: raise HTTPException(400,"Transfer encoding rejected.")
    if not post: return 0
    if headers.get_all("Origin")!=[BASE] or headers.get("X-Studio")!="1":
        raise HTTPException(403,"Request rejected.")
    pdf=path=="/api/pdf"
    if headers.get_content_type()!=("application/pdf" if pdf else "application/json"):
        raise HTTPException(415,"Unsupported request type.")
    values=headers.get_all("Content-Length") or []
    if len(values)!=1 or not values[0].isascii() or not values[0].isdigit() or len(values[0])>8 or int(values[0])>(5000000 if pdf else 200000):
        raise HTTPException(413,"Upload a PDF up to 5 MB or shorten the text.")
    return int(values[0])

def dispatch(path,key,body):
    with lock:
        prune()
        if path=="/api/session" and body is None: return bootstrap(key)
        if body is None: raise HTTPException(404,"Page not found.")
        if key not in sessions: raise HTTPException(401,"Session expired. Reload to start again.")
        entry=sessions[key]
        now=time.monotonic()
        while recent and recent[0]<now-60: recent.popleft()
        if len(recent)>=60: raise HTTPException(429,"Please wait a minute before trying again.")
        recent.append(now)
        entry["seen"]=now
        if path=="/api/pdf": result=extract(body)
        elif path=="/api/clear": result=clear(entry)
        elif path in ROUTES:
            schema,fn=ROUTES[path]
            result=fn(schema.model_validate_json(body),entry)
        else: raise HTTPException(404,"Endpoint not found.")
        return None,result

class Handler(BaseHTTPRequestHandler):
    server_version="Aurum"
    sys_version=""
    timeout=15
    def log_message(self,*args): pass
    def send_data(self,code,content,mime="application/json",key=None):
        if not isinstance(content,bytes): content=json.dumps(content,allow_nan=False).encode()
        self.send_response(code)
        for k,v in SECURITY.items(): self.send_header(k,v)
        if key: self.send_header("Set-Cookie",f"studio={key}; Path=/; HttpOnly; SameSite=Strict")
        self.send_header("Content-Type",mime)
        self.send_header("Content-Length",str(len(content)))
        self.send_header("Connection","close")
        self.end_headers()
        self.wfile.write(content)
    def handle_app(self):
        try:
            post=self.command=="POST"
            size=verify(self.headers,self.path,post)
            if not post and self.path in ASSETS:
                name,mime=ASSETS[self.path]
                return self.send_data(200,(ROOT.parents[1]/"frontend"/name).read_bytes(),mime)
            cookie=SimpleCookie(self.headers.get("Cookie","")).get("studio")
            body=self.rfile.read(size) if post else None
            if post and len(body)!=size: raise HTTPException(400,"Incomplete request.")
            key,data=dispatch(self.path,cookie.value if cookie else None,body)
            self.send_data(200,data,key=key)
        except (ValidationError,CookieError):
            self.send_data(422,{"detail":"Check input fields and length limits."})
        except HTTPException as exc:
            self.send_data(exc.code,{"detail":exc.message})
        except (ConnectionError,TimeoutError): return
        except Exception:
            self.send_data(500,{"detail":"Local operation failed. Check the runtime and try again."})
    do_GET=do_POST=handle_app

class LocalServer(ThreadingMixIn,HTTPServer):
    daemon_threads=True
    allow_reuse_address=False
    slots=threading.BoundedSemaphore(12)
    def process_request(self,request,addr):
        if not self.slots.acquire(blocking=False): return self.shutdown_request(request)
        try: super().process_request(request,addr)
        except Exception:
            self.slots.release()
            raise
    def process_request_thread(self,*args):
        try: super().process_request_thread(*args)
        finally: self.slots.release()
    def service_actions(self):
        if lock.acquire(blocking=False):
            try: prune()
            finally: lock.release()

if __name__=="__main__":
    if os.getenv("CAREER_AI")=="1": engine=load_ai()
    with LocalServer(("127.0.0.1",PORT),Handler) as server:
        print("Aurum ready at",BASE,flush=True)
        if os.getenv("STUDIO_OPEN")=="1": webbrowser.open(BASE)
        try: server.serve_forever()
        except KeyboardInterrupt: pass


