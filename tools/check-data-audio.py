# -*- coding: utf-8 -*-
"""يتأكد إن كل نص في أقسام المحاصيل الآمنة (crop_symptoms[*-safe]) في data/diagnose.json
ليه مقطع صوتي في assets/js/diagnosis-audio-clips.js وملف في assets/audio/."""
import json, os, re, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d = json.load(open(os.path.join(root, 'data/diagnose.json'), encoding='utf-8'))
s = open(os.path.join(root, 'assets/js/diagnosis-audio-clips.js'), encoding='utf-8').read()
m = re.match(r'^window\.AgroMoonDiagnosisClips = (\{.*\});\s*$', s, re.S)
clips = json.loads(m.group(1))
texts = []
for cid, lst in d['crop_symptoms'].items():
    for e in lst:
        if not str(e.get('id', '')).endswith('-safe'):
            continue
        texts.append((e['id'], 'label', e['label']))
        for i, c in enumerate(e.get('causes') or [], 1):
            texts.append((e['id'], 'sign%d' % i, c['title']))
            texts.append((e['id'], 'detail%d' % i, c['detail']))
        for i, st in enumerate(e.get('steps') or [], 1):
            texts.append((e['id'], 'step%d' % i, st))
        if e.get('none_note'):
            texts.append((e['id'], 'note', e['none_note']))
missing = []
for eid, part, t in texts:
    cid = clips.get(t)
    if not cid or not os.path.exists(os.path.join(root, 'assets/audio', cid + '.mp3')):
        missing.append((eid, part, t[:60]))
print('نصوص أقسام المحاصيل: %d — بدون ملف: %d' % (len(texts), len(missing)))
for row in missing[:20]:
    print('  ', row)
sys.exit(1 if missing else 0)
