"""Publish only the practice interface. Require a backup and check remote drift."""
import sys
import reg_ru_release as reg
from pathlib import Path

BASE = {
    "manager-history.js": "8cfc6664cd022f29896f23facb9a69a0c532ca19247d036751048f65765b447a",
    "index.html": "28ce8693c6397f976769d52dfab67cc7b6309c8790091c21ac8b744d1747cb2a",
}
reg.FILES = tuple(BASE)
if sys.argv[1] == 'deploy':
    for name, actual in reg.load_backup().items():
        if actual not in (BASE[name],reg.digest(Path(name).read_bytes())):
            raise SystemExit('Unexpected remote version for '+name+' '+str(actual))
reg.main()
