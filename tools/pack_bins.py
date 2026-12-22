# Published pages only serve known web types, so binary data ships as gzip + base64 inside JSON.
import glob, gzip, base64, json, os
os.chdir(os.path.dirname(os.path.abspath(__file__)) + '/../assets'); tot = 0
for f in sorted(glob.glob('*.bin')):
    raw = open(f, 'rb').read(); s = json.dumps({'gz': base64.b64encode(gzip.compress(raw, 9, mtime=0)).decode()}); open(f[:-4] + '.pack.json', 'w').write(s); tot += len(s); print(f, len(raw), '->', len(s))
print('total', tot)
