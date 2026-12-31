from pathlib import Path
import re
from html.parser import HTMLParser
p=Path(__file__).resolve().parent
s=(p/'index.html').read_text(encoding='utf-8')
css=(p/'styles/main.css').read_text(encoding='utf-8')
s=re.sub(r'\?v=\d+(?=")','',s)
s=s.replace('<link rel="stylesheet" href="styles/main.css" />','<style>\n'+css+'\n</style>')
srcs=[]
def script(m):
 src=m[1];srcs.append(src)
 code=(p/src).read_text(encoding='utf-8')
 # Thư viện PeerJS (chơi online) được phép gọi mạng; mã của game thì không.
 assert 'vendor/' in src or not re.search(r'\bfetch\(|url\(https',code),src
 return '<script>\n'+code.replace('</script','<\\/script')+'\n</script>'
s=re.sub(r'<script src="([^"]+)"></script>',script,s)
assert s.count('<script>')==s.count('</script>')==len(srcs)>32
assert not re.search(r'<script src|<link |@import ',s)
assert sorted(srcs)==sorted(f.relative_to(p).as_posix() for f in (p/'js').rglob('*.js'))
class Check(HTMLParser):
 def __init__(self):
  super().__init__();self.ids=[];self.elements=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if 'id' in a:self.ids.append(a['id'])
  if 'src' in a:assert not a['src'] or a['src'].startswith('data:'),a
  self.elements.append({'tag':tag,**a})
parser=Check();parser.feed(s)
assert len(parser.ids)==len(set(parser.ids))
print('Scripts',len(srcs),'unique ids',len(set(parser.ids)))
out=p/'Eclipse-Starfall-3.2.html'
out.write_bytes(s.encode('utf-8'))
print(out)
