"""Publish only the practice interface. Require a backup and check remote drift."""
import sys
import reg_ru_release as reg
from pathlib import Path

BASE = {
    "manager-history.js": "e8a174a37a4ba7c98d9fce98474c3384587692dd913065eab309bbee91f440bb",
    "negotiation-lab.js": "c07f686b5affb5ef2fb45ab90f7b614d30e66470f7396684e38327632356f84e",
    "index.html": "9f445da9cf34ad09ffee35b0a82503536ed303f65122da0780a79957f8bbaab4",
}
reg.FILES = tuple(BASE)
if sys.argv[1] == 'deploy':
    for name, actual in reg.load_backup().items():
        if actual not in (BASE[name],reg.digest(Path(name).read_bytes())):
            raise SystemExit('Unexpected remote version for '+name+' '+str(actual))
reg.main()
