"""Publish only the practice interface. Require a backup and check remote drift."""
import sys
import reg_ru_release as reg
from pathlib import Path

BASE = {
    "cold-call-voice-v5.js": "35e64345475c3638811cecea12a8d65d01fcfc1ea658def48777a4b9c70bc990",
    "manager-history.js": "3f42b3b664f2beecefc3e6cdc7341483cc22a520981019101c7abd822282c30b",
    "negotiation-lab.js": "c07f686b5affb5ef2fb45ab90f7b614d30e66470f7396684e38327632356f84e",
    "index.html": "ceffc1a5a23f7fc444dc0acef7f50d38451c125c59773266ce08c16638c48c65",
}
reg.FILES = tuple(BASE)
if sys.argv[1] == 'deploy':
    for name, actual in reg.load_backup().items():
        if actual not in (BASE[name],reg.digest(Path(name).read_bytes())):
            raise SystemExit('Unexpected remote version for '+name+' '+str(actual))
reg.main()
