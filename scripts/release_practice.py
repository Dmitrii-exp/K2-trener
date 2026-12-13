"""Publish only the practice interface. Require a backup and check remote drift."""
import sys
import reg_ru_release as reg
from pathlib import Path

BASE = {
    "manager-history.js": "368a0469b8c7f27105ab8093932bd8bbe5607861f168dba5ffa4ae9cf090878b",
    "cold-call-voice-v5.js": "19f6de1c469dffa85074d3f2d74d0a55fb774551994573ec7b753554f251ef14",
    "negotiation-lab.js": "023083152c2774fefe133dd15cea93d071e7338d013050842479646253880845",
    "index.html": "8b06f5290673fdaf275ce36c5e3561c38328996e3bd7e6de7b4b093dd5f2ae35",
}
reg.FILES = tuple(BASE)
if sys.argv[1] == 'deploy':
    for name, actual in reg.load_backup().items():
        if actual not in (BASE[name],reg.digest(Path(name).read_bytes())):
            raise SystemExit('Unexpected remote version for '+name+' '+str(actual))
reg.main()
