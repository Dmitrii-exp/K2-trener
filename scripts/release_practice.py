"""Publish only the practice interface. Require a backup and check remote drift."""
import sys
import reg_ru_release as reg
from pathlib import Path

BASE = {
    "cold-call-voice-v5.js": "eee0cad2ae0f1b6725a52357a1d6943409f9e4f671c778208b7015d0fe48750f",
    "manager-history.js": "e8a174a37a4ba7c98d9fce98474c3384587692dd913065eab309bbee91f440bb",
    "negotiation-lab.js": "c07f686b5affb5ef2fb45ab90f7b614d30e66470f7396684e38327632356f84e",
    "index.html": "dbebc31f762dd6a6851bc9bc0c69a51ef2a8da8800ec7c98f13001bf22df0304",
}
reg.FILES = tuple(BASE)
if sys.argv[1] == 'deploy':
    for name, actual in reg.load_backup().items():
        if actual not in (BASE[name],reg.digest(Path(name).read_bytes())):
            raise SystemExit('Unexpected remote version for '+name+' '+str(actual))
reg.main()
