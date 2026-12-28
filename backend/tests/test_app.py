import json,unittest
from email.message import Message
from pydantic import ValidationError
from backend.app import server as app

def pdf_fixture():
    stream=b"BT /F1 12 Tf 30 710 Td (Built Python and SQL reports using Excel for a retail team.) Tj ET"
    objects=[b"<</Type/Catalog/Pages 2 0 R>>",b"<</Type/Pages/Kids[3 0 R]/Count 1>>",
        b"<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</Font<</F1 4 0 R>>>>/Contents 5 0 R>>",
        b"<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>",
        b"<</Length %d>>\nstream\n"%len(stream)+stream+b"\nendstream"]
    data=b"%PDF-1.4\n"
    offsets=[]
    for i,o in enumerate(objects,1):
        offsets.append(len(data))
        data+=b"%d 0 obj\n"%i+o+b"\nendobj\n"
    pos=len(data)
    data+=b"xref\n0 6\n0000000000 65535 f \n"+b"".join(b"%010d 00000 n \n"%i for i in offsets)
    return data+b"trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n%d\n%%%%EOF\n"%pos

class Tests(unittest.TestCase):
    def setUp(self):
        app.sessions.clear()
        app.recent.clear()
        self.key,self.base=app.bootstrap(None)
    def send(self,route,**kw):
        return app.dispatch("/api/"+route,self.key,json.dumps(kw).encode())[1]
    def test_all_roles(self):
        self.assertEqual(len(app.ROLES),131)
        self.assertEqual(sorted(app.ROLES),sorted(sum(app.GROUPS.values(),[])))
        for role in app.ROLES:
            c=app.Coach()
            c.start(app.sample,role)
            for i in range(3): c.submit("My approach")
            self.assertIsNone(c.question)
            self.assertIsNone(c.report()["average"])
    def test_isolation(self):
        self.assertIsNone(self.base['state'])
        other,meta=app.bootstrap(None)
        self.assertIsNone(meta['state'])
        app.dispatch('/api/analyze',other,json.dumps(dict(cv=app.sample,role='Data Analyst')).encode())
        self.send('clear')
        self.assertIsNone(app.bootstrap(self.key)[1]['state'])
        self.assertTrue(app.bootstrap(other)[1]['state'])
        with self.assertRaises(app.HTTPException):app.dispatch('/api/clear','forged',b'{}')
    def test_expiry(self):
        app.sessions[self.key]['seen']-=1900
        app.prune()
        self.assertNotIn(self.key,app.sessions)
    def test_session(self):
        r=self.send("analyze",cv=app.sample,role="Specialist",jd="Python and Kubernetes")
        self.assertEqual(r["coverage"],50)
        self.assertNotIn(app.sample,json.dumps(r))
        r2=self.send("task",name=r['roadmap'][0],version=r['version'])
        self.assertEqual(len(r2["done"]),1)
        with self.assertRaises(app.HTTPException):self.send("answer",version=r["version"],answer="stale")
        for n in range(2):r2=self.send('answer',version=r2['version'],answer='Example')
        self.assertIsNone(r2["question"])
        self.assertEqual(self.send("restart",version=r2["version"])["interview"],[])
    def test_inputs(self):
        for data in (dict(cv='x',role='Data Analyst'),dict(cv=app.sample,role='x',extra=1),dict(cv='x'*30001,role='x')):
            with self.assertRaises(ValidationError):self.send('analyze',**data)
        with self.assertRaises(app.HTTPException):self.send('analyze',cv=app.sample,role='unknown')
    def test_guards(self):
        h=Message()
        for key,val in {"Origin":app.BASE,"Host":app.HOST,"X-Studio":"1","Content-Type":"application/pdf","Content-Length":"220"}.items(): h[key]=val
        self.assertEqual(app.verify(h,"/api/pdf",True),220)
        for key,val in (("Content-Length","5000001"),("Origin","https://example.org"),("Host","example.org"),("X-Studio","0"),("Content-Type","text/plain")):
            old=h[key]
            h.replace_header(key,val)
            with self.assertRaises(app.HTTPException):app.verify(h,"/api/pdf",True)
            h.replace_header(key,old)
        h['Content-Length']='2'
        with self.assertRaises(app.HTTPException):app.verify(h,"/api/pdf",True)
    def test_rate(self):
        for i in range(60): self.send('clear')
        with self.assertRaises(app.HTTPException) as cm:self.send('clear')
        self.assertEqual(cm.exception.code,429)
    def test_pdf(self):
        self.assertIn("Python",app.extract(pdf_fixture())["text"])
        for data in [b"not pdf",b"%PDF-bad"]:
            with self.assertRaises(app.HTTPException):app.extract(data)
if __name__=="__main__":unittest.main()


