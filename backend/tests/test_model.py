import json
import unittest
from pathlib import Path
from unittest.mock import patch
from types import SimpleNamespace
from models import qwen3_4b as qwen
from backend.app import coach


class ModelTests(unittest.TestCase):
    def test_model_files(self):
        root = Path(__file__).parents[2] / "models" / qwen.MODEL.split("/")[1]
        index = json.loads((root / "model.safetensors.index.json").read_text())
        self.assertEqual(set(index["weight_map"].values()), set(qwen.WEIGHTS))
        self.assertEqual(json.loads((root / "config.json").read_text())["model_type"], "qwen3")
        self.assertIs(coach.load_ai, qwen.load_ai)

    def test_pinned_download(self):
        def snapshot_download(**opts):
            self.assertEqual(opts["repo_id"], qwen.MODEL)
            self.assertEqual(opts["revision"], qwen.REVISION)
            return "cache"
        hub = SimpleNamespace(snapshot_download=snapshot_download)
        with patch.dict("sys.modules", {"huggingface_hub": hub}):
            with patch.object(Path, "stat", lambda p: SimpleNamespace(st_size=qwen.WEIGHTS[p.name])):
                self.assertEqual(qwen.download(), Path("cache"))
            with patch.object(Path, "stat", lambda p: SimpleNamespace(st_size=0)):
                with self.assertRaises(RuntimeError):
                    qwen.download()
