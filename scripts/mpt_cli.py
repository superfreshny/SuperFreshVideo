#!/usr/bin/env python3
"""Run MoneyPrinterTurbo's cli.py, trusting SSL_CERT_FILE for the Edge TTS voice.

edge-tts pins certifi's CA bundle, so behind a TLS-inspecting proxy (corporate
networks, cloud sandboxes) the Bangla voiceover fails with "self-signed
certificate in certificate chain". When SSL_CERT_FILE is set, this points
edge-tts at that bundle instead. Run it from vendor/MoneyPrinterTurbo.
"""

import os
import runpy
import ssl
import sys

cafile = os.environ.get("SSL_CERT_FILE")
if cafile and os.path.isfile(cafile):
    try:
        import edge_tts.communicate as communicate

        communicate._SSL_CTX = ssl.create_default_context(cafile=cafile)
    except (ImportError, AttributeError):
        pass

sys.path.insert(0, os.getcwd())
sys.argv[0] = "cli.py"
runpy.run_path("cli.py", run_name="__main__")
