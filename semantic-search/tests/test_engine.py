import unittest
from concurrent.futures import ThreadPoolExecutor
from threading import Event
from unittest.mock import patch

from app.main import Engine


class EngineTest(unittest.TestCase):
    def test_concurrent_requests_share_one_model(self):
        engine = Engine()
        loading = Event()
        release = Event()
        second_started = Event()
        model = object()

        def load_model(**kwargs):
            loading.set()
            if not release.wait(timeout=5):
                raise TimeoutError("Model load was not released")
            return model

        def second_request():
            second_started.set()
            return engine.loaded_model()

        with patch("app.main.TextEmbedding", side_effect=load_model) as constructor:
            with ThreadPoolExecutor(max_workers=2) as executor:
                first = executor.submit(engine.loaded_model)
                try:
                    self.assertTrue(loading.wait(timeout=5))
                    second = executor.submit(second_request)
                    self.assertTrue(second_started.wait(timeout=5))
                finally:
                    release.set()
                self.assertIs(first.result(timeout=5), model)
                self.assertIs(second.result(timeout=5), model)
            constructor.assert_called_once()

    def test_failed_load_can_be_retried(self):
        engine = Engine()
        model = object()
        with patch("app.main.TextEmbedding", side_effect=[RuntimeError("load failed"), model]) as constructor:
            with self.assertRaisesRegex(RuntimeError, "load failed"):
                engine.loaded_model()
            self.assertIs(engine.loaded_model(), model)
            self.assertIs(engine.loaded_model(), model)
            self.assertEqual(constructor.call_count, 2)


if __name__ == "__main__":
    unittest.main()
