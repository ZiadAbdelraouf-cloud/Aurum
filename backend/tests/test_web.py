import io, json, unittest
from api.index import app
from backend.tests.test_app import pdf_fixture

class Hosted(unittest.TestCase):
    def call(self, op, payload=None, site='same-origin'):
        body = payload if isinstance(payload,bytes) else json.dumps(payload).encode()
        env = dict(QUERY_STRING='op='+op,REQUEST_METHOD='GET' if payload is None else 'POST',
                   CONTENT_LENGTH=str(len(body)),HTTP_X_STUDIO='1',HTTP_SEC_FETCH_SITE=site,
                   CONTENT_TYPE='application/pdf' if op=='pdf' else 'application/json')
        env['wsgi.input'] = io.BytesIO(body)
        response=[]
        result=json.loads(app(env,lambda status,headers:response.append(status))[0])
        return int(response[0][:3]),result

    def test_catalog(self):
        status,meta=self.call('session')
        self.assertEqual((status,len(meta['roles']),meta['state']['coverage']),(200,131,60))
        for role in meta['roles']:
            status,result=self.call('analyze',dict(cv=meta['sample'],role=role))
            self.assertEqual((status,len(result['cards'])),(200,3))
            self.assertNotIn(meta['sample'],json.dumps(result))
    def test_pdf(self):
        self.assertIn('Python',self.call('pdf',pdf_fixture())[1]['text'])
        self.assertEqual(self.call('pdf',b'bad')[0],422)
    def test_guards(self):
        self.assertEqual(self.call('analyze',{},'cross-site')[0],403)
        self.assertEqual(self.call('analyze',{})[0],422)
        self.assertEqual(self.call('pdf',b'a'*4000001)[0],413)

