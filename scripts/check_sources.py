"""Fail visibly when an archived publication changes; review before importing."""
import hashlib,json,urllib.request
from pathlib import Path
sources=json.loads(Path('data/normalized/sources.json').read_text())
changed=False
for source in sources:
 try:
  request=urllib.request.Request(source['url'],headers={'User-Agent':'Mozilla/5.0'})
  digest=hashlib.sha256(urllib.request.urlopen(request,timeout=60).read()).hexdigest()
  if digest!=source['sha256']:
   print('Source changed:',source['url'],digest)
   changed=True
 except Exception as error:
  print('Source check failed:',source['url'],error)
  changed=True
raise SystemExit(1 if changed else 0)
