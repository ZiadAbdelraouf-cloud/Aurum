"""Exercise the callback embedded in the notebook without a network or GPU."""
import base64, json, unittest, types
from pathlib import Path
from backend.tests.test_app import pdf_fixture

class NotebookBridge(unittest.TestCase):
    def setUp(self):
        n=json.loads((Path(__file__).parents[2]/'notebooks/Aurum_Colab.ipynb').read_text(encoding='utf8'))
        studio=types.ModuleType('studio')
        exec(''.join(n['cells'][3]['source']).split('\n',1)[1],studio.__dict__)
        bridge=''.join(n['cells'][-1]['source'])
        compile(bridge,'notebook','exec')
        scope={'studio':studio}
        exec(bridge.split('from google.colab')[0]+'\n'+bridge[bridge.index('def aurum_session'):bridge.index('aurum_request =')],scope)
        self.session=scope['aurum_session']
    def test_lifecycle(self):
        call=self.session((None,None))
        meta=call('session',{})['value']
        self.assertIsNone(meta['model'])
        self.assertIsNone(meta['state'])
        self.assertEqual(len(meta['roles']),131)
        cv=call('pdf',{'pdf':base64.b64encode(pdf_fixture()).decode()})['value']['text']
        s=call('analyze',dict(cv=cv,role='Data Analyst'))['value']
        self.assertEqual(s['coverage'],60)
        changed=call('task',dict(name=s['roadmap'][0],version=s['version']))['value']
        self.assertEqual(len(changed['done']),1)
        self.assertFalse(call('answer',dict(version=s['version'],answer='stale'))['ok'])
        for _ in range(3):
            changed=call('answer',dict(version=changed['version'],answer='My example.'))['value']
        self.assertIsNone(changed['question'])
        self.assertEqual(call('restart',dict(version=changed['version']))['value']['interview'],[])
        call('clear',{})
        self.assertIsNone(call('session',{})['value']['state'])
        self.assertFalse(call('unknown',{})['ok'])
    def test_model(self):
        class Fake:
            def invoke(self,data):
                return dict(skills=['Python'],tip='Test tip',question='A question?',feedback='Example',met=[True,True,False])
        call=self.session((None,Fake()))
        self.assertIsNone(call('session',{})['value']['state'])
        self.assertEqual(call('session',{})['value']['model'],'Qwen/Qwen3-4B-Instruct-2507')
        s=call('analyze',dict(cv='Used Python for dashboard development',role='Data Analyst'))['value']
        self.assertEqual(s['question'],'A question?')
        report=call('answer',dict(version=s['version'],answer='an example'))['value']
        self.assertEqual(report['interview'][0]['score'],67)
