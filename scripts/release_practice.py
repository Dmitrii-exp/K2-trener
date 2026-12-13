"""Publish only the practice interface. Require a backup and check remote drift."""
import sys
import reg_ru_release as reg
from pathlib import Path

BASE = {
    "cold-call-voice-v5.js": "aafcb6bee0d37cc47992ad45d388ec56a263734246734ad7e453ff9c04d7becd",
    "manager-history.js": "e8a174a37a4ba7c98d9fce98474c3384587692dd913065eab309bbee91f440bb",
    "negotiation-lab.js": "c07f686b5affb5ef2fb45ab90f7b614d30e66470f7396684e38327632356f84e",
    "index.html": "53f954799c8b94691188963326904e9fa13353a06de00f0b56865caa61ba93a0",
}
reg.FILES = tuple(BASE)
if sys.argv[1] == 'deploy':
    for name, actual in reg.load_backup().items():
        if actual not in (BASE[name],reg.digest(Path(name).read_bytes())):
            raise SystemExit('Unexpected remote version for '+name+' '+str(actual))
reg.main()
