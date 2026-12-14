"""Publish only the practice interface. Require a backup and check remote drift."""
import sys
import reg_ru_release as reg
from pathlib import Path

BASE = {
    "cold-call-voice-v5.js": "ec4508891c7a240f4730d8e616dbc6859d8be9d0c2747ee40f168d61b631d1aa",
    "manager-history.js": "20fdac9643c9cbfa8160fc732c508a0d110e1b6b351ba355c2a960d1e6ab8fb9",
    "negotiation-lab.js": "c07f686b5affb5ef2fb45ab90f7b614d30e66470f7396684e38327632356f84e",
    "index.html": "063b24a73f47ce58c917bbaa8c76e26527129e456a8e0c5dfc29261826407636",
}
reg.FILES = tuple(BASE)
if sys.argv[1] == 'deploy':
    for name, actual in reg.load_backup().items():
        if actual not in (BASE[name],reg.digest(Path(name).read_bytes())):
            raise SystemExit('Unexpected remote version for '+name+' '+str(actual))
reg.main()
