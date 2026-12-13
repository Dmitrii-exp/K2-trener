"""Publish only the practice interface. Require a backup and check remote drift."""
import sys
import reg_ru_release as reg
from pathlib import Path

BASE = {
    "cold-call-voice-v5.js": "1edc583253821ede83221f8bd9427e6c605460f09c687c17de80ab0ef5404cfd",
    "manager-history.js": "e8a174a37a4ba7c98d9fce98474c3384587692dd913065eab309bbee91f440bb",
    "negotiation-lab.js": "c07f686b5affb5ef2fb45ab90f7b614d30e66470f7396684e38327632356f84e",
    "index.html": "48ba176a6924f75368b7816775fa1df3610022f26b78d493cf8a97ab51836bdc",
}
reg.FILES = tuple(BASE)
if sys.argv[1] == 'deploy':
    for name, actual in reg.load_backup().items():
        if actual not in (BASE[name],reg.digest(Path(name).read_bytes())):
            raise SystemExit('Unexpected remote version for '+name+' '+str(actual))
reg.main()
