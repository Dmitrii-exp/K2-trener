"""Publish only the practice interface. Require a backup and check remote drift."""
import sys
import reg_ru_release as reg
from pathlib import Path

BASE = {
    "cold-call-voice-v5.js": "51b4652315772afdcbef90999937c25c88ecfa02d84e4cbe6382c4298eb72e85",
    "manager-history.js": "20fdac9643c9cbfa8160fc732c508a0d110e1b6b351ba355c2a960d1e6ab8fb9",
    "negotiation-lab.js": "c07f686b5affb5ef2fb45ab90f7b614d30e66470f7396684e38327632356f84e",
    "index.html": "0754e5c74080a65c1488973a634542e424f09369666c0c362340daea595cb878",
}
reg.FILES = tuple(BASE)
if sys.argv[1] == 'deploy':
    for name, actual in reg.load_backup().items():
        if actual not in (BASE[name],reg.digest(Path(name).read_bytes())):
            raise SystemExit('Unexpected remote version for '+name+' '+str(actual))
reg.main()
