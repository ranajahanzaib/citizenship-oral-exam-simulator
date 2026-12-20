"""Normalize archived USCIS publications. Requires pdftotext for PDF refresh."""
from html.parser import HTMLParser
from sanitize_html import sanitize_html
from pathlib import Path
import re,json,hashlib,datetime,urllib.request,sys
root=Path(__file__).resolve().parents[1]
official=root/'data/official'
urls={'2025':'https://www.uscis.gov/sites/default/files/document/questions-and-answers/2025-Civics-Test-128-Questions-and-Answers.pdf','2008':'https://www.uscis.gov/civics-questions-and-answers-2008-version'}
if '--refresh' in sys.argv:
 import subprocess
 hashes={}
 for v,ext in [('2025','pdf'),('2008','html'),('updates','html')]:
  url=urls.get(v,'https://www.uscis.gov/citizenship/testupdates')
  req=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'})
  raw=urllib.request.urlopen(req).read()
  name='testupdates.html' if v=='updates' else f'{v}.{ext}'
  hashes[name]=hashlib.sha256(raw).hexdigest()
  (official/name).write_bytes(sanitize_html(raw) if ext=='html' else raw)
 (official/'source-hashes.json').write_text(json.dumps(hashes,indent=2)+'\n')
 (official/'retrieval.json').write_text(json.dumps({v:datetime.datetime.now(datetime.timezone.utc).date().isoformat() for v in ['2008','2025','updates']},indent=2)+'\n')
 subprocess.run(['pdftotext','-layout',str(official/'2025.pdf'),str(official/'2025.txt')],check=True)
class Node:
 def __init__(self,tag='',attrs=[]): self.tag=tag; self.attrs=dict(attrs); self.children=[]
 def content(self): return ''.join(c if isinstance(c,str) else c.content() for c in self.children)
class Parser(HTMLParser):
 def __init__(self): super().__init__(); self.root=Node(); self.stack=[self.root]
 def handle_starttag(self,t,a):
  if t in ('li',) and self.stack[-1].tag=='li': self.stack.pop()
  n=Node(t,a); self.stack[-1].children.append(n)
  if t not in ('br','img','meta','link','input','hr','source','wbr','area','base','embed','param','track','col'): self.stack.append(n)
 def handle_endtag(self,t):
  for i in range(len(self.stack)-1,0,-1):
   if self.stack[i].tag==t: self.stack=self.stack[:i]; break
 def handle_data(self,d): self.stack[-1].children.append(d)
def walk(n):
 yield n
 for c in n.children:
  if isinstance(c,Node): yield from walk(c)
def clean(s): return ' '.join(s.split())
def direct(n,tag): return [c for c in n.children if isinstance(c,Node) and c.tag==tag]
def record(v,num,q,answers,cat,sub):
 star='*' in q
 q=q.replace('*','').strip()
 count=1
 m=re.search(r'(?:name|describe|what are|what were|give) (two|three|four)\b',q,re.I)
 if m: count={'two':2,'three':3,'four':4}[m.group(1).lower()]
 dyn=any('visit uscis' in a.lower() or 'answers will vary' in a.lower() for a in answers)
 return dict(id=f'{v}-{num}',version=v,number=num,question=q,answers=answers,category=cat,subcategory=sub,special=star,required=count,dynamic=dyn)
rows=[]
p=Parser(); p.feed((official/'2008.html').read_text())
cat=''; sub=''
for n in walk(p.root):
 if n.tag=='p':
  s=clean(n.content())
  if s in ['AMERICAN GOVERNMENT','AMERICAN HISTORY','INTEGRATED CIVICS']: cat=s
  elif re.match(r'^[A-C]: ',s): sub=s
 if n.tag=='ol' and 'start' in n.attrs or n.tag=='ol':
  lis=direct(n,'li')
  if not lis or not direct(lis[0],'ul'): continue
  start=int(n.attrs.get('start','1'))
  for j,li in enumerate(lis):
   ul=direct(li,'ul')
   if not ul: continue
   q=clean(''.join(c for c in li.children if isinstance(c,str)))
   answers=[clean(a.content()) for a in direct(ul[0],'li')]
   if not q and start+j==87: q='Name one American Indian tribe in the United States.'
   if not answers: continue
   rows.append(record('2008',start+j,q,answers,cat,sub))
tribes=next(n for n in walk(p.root) if n.tag=='ul' and direct(n,'li') and clean(direct(n,'li')[0].content())=='Cherokee')
rows.append(record('2008',87,'Name one American Indian tribe in the United States.',[clean(a.content()) for a in direct(tribes,'li')],'AMERICAN HISTORY','C: Recent American History and Other Important Historical Information'))
rows.sort(key=lambda r:(r['version'],r['number']))
lines=(official/'2025.txt').read_text().replace('\f','\n').splitlines()
cat='';sub='';cur=None; bullet=False
for line in lines:
 s=line.strip()
 if not s or re.match(r'^\d+ of 19\s',s) or s=='*': continue
 m=re.match(r'^(\d+)\.\s+(.*)',s)
 if m:
  cur=record('2025',int(m[1]),m[2],[],cat,sub); rows.append(cur); bullet=False
 elif s in ['AMERICAN GOVERNMENT','AMERICAN HISTORY','INTEGRATED CIVICS','SYMBOLS AND HOLIDAYS']:
  cat=s;cur=None
 elif re.match(r'^[A-C]: ',s):
  sub=s;cur=None
 elif cur and s.startswith('•'):
  cur['answers'].append(s[1:].strip()); bullet=True
 elif cur and bullet and cur['answers']:
  
  if not s.startswith('For a complete list'): cur['answers'][-1]+=' '+s
 elif cur and not bullet:
  cur['question']+=' '+s
for x in rows:
 x['dynamic']=any('visit uscis' in a.lower() or 'answers will vary' in a.lower() for a in x['answers'])
 if '*' in x['question']:
  x['special']=True; x['question']=x['question'].replace('*','').strip()
for v,total in [('2008',100),('2025',128)]:
 r=[x for x in rows if x['version']==v]
 print(v,len(r),'stars',sum(x['special'] for x in r))
 assert [x['number'] for x in r]==list(range(1,total+1)),[x['number'] for x in r]
 assert sum(x['special'] for x in r)==20
out=root/'data/normalized/questions.json';out.write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
retrieved=json.loads((official/'retrieval.json').read_text())
hashes=json.loads((official/'source-hashes.json').read_text())
sources=[]
for v,ext in [('2008','html'),('2025','pdf'),('updates','html')]:
 name='testupdates.html' if v=='updates' else f'{v}.{ext}'
 sources.append(dict(version=v,url=urls.get(v,'https://www.uscis.gov/citizenship/testupdates'),
                     sha256=hashes[name],archiveSha256=hashlib.sha256((official/name).read_bytes()).hexdigest(),
                     retrieved=retrieved[v]))
(root/'data/normalized/sources.json').write_text(json.dumps(sources,indent=2)+'\n')
# National answers are copied from the archived USCIS updates page.
updates=Parser(); updates.feed((official/'testupdates.html').read_text())
nodes=list(walk(updates.root)); registry=[]; section='2008'
for i,n in enumerate(nodes):
 if n.tag!='p': continue
 m=re.match(r'^(\d+)\. ',clean(n.content()))
 if not m: continue
 num=int(m[1])
 if num==23 and 'Name your U.S. Representative' not in clean(n.content()): section='2025'
 # The second section begins with question 23 about senators.
 if section=='2025' and num==23: pass
 if num not in ({28,29,39,40,46,47} if section=='2008' else {30,38,39,57}): continue
 u=next((a for a in nodes[i+1:] if a.tag=='ul'),None)
 if not u: continue
 answers=[clean(a.content()) for a in direct(u,'li')]
 if answers:
  registry.append(dict(id=f'{section}-{num}',answers=answers,source='https://www.uscis.gov/citizenship/testupdates',verified=retrieved['updates']+'T00:00:00Z',effective=retrieved['updates'],jurisdiction='United States',revision=hashes['testupdates.html'][:16]))
(root/'data/normalized/registry.json').write_text(json.dumps(registry,ensure_ascii=False,indent=2)+'\n')
