# Bande-son originale synthétisée (aucun échantillon externe) : musique 120 BPM calée sur les sections du film,
# effets sonores placés sur les repères réels (taps, glissés) et les transitions de la timeline.
# Usage : python audio.py <film>   -> sortie/<film>-audio.wav
import json, sys
import numpy as np
from scipy.signal import lfilter, butter, sosfilt, fftconvolve
from scipy.io import wavfile

SR = 48000
film = sys.argv[1]
R = json.load(open(f'sortie/{film}-reperes.json', encoding='utf8'))
DUREE = R['duree']
N = int(DUREE * SR) + SR
rng = np.random.default_rng(7)
BPM = 120; TEMPS = 60 / BPM

SECTIONS = {
    'principal': [(0, 'intro'), (6.0, 'build'), (13.4, 'groove1'), (39.4, 'break'), (44.1, 'groove2'), (85.3, 'lift'), (97.4, 'outro')],
    'vertical': [(0, 'intro'), (5.4, 'build'), (12.4, 'groove1'), (24.6, 'break'), (29.1, 'groove2'), (70.3, 'lift'), (77.4, 'outro')],
    'teaser': [(0, 'intro'), (2.2, 'build'), (3.6, 'groove2'), (11.2, 'lift'), (21.0, 'outro')],
}[film]
NIV = {  # pad, arp, kick, basse, hats, brillance
    'intro': (.55, 0, 0, 0, 0, 0), 'build': (.8, .55, 0, .35, 0, 0), 'groove1': (.7, .6, .75, .7, .35, 0),
    'break': (.85, .7, 0, .2, 0, .3), 'groove2': (.7, .7, 1, .9, .55, .2), 'lift': (.8, .8, 1, 1, .7, .6), 'outro': (.9, .2, 0, .25, 0, .4),
}

t = np.arange(N) / SR
def niveaux(lissage=0.35):
    """Courbes de niveau par couche, lissées aux changements de section."""
    out = np.zeros((6, N))
    for i, (d, nom) in enumerate(SECTIONS):
        f = SECTIONS[i + 1][0] if i + 1 < len(SECTIONS) else DUREE + 1
        a, b = int(d * SR), int(min(f, DUREE + 1) * SR)
        out[:, a:b] = np.array(NIV[nom])[:, None]
    k = int(lissage * SR); noyau = np.ones(k) / k
    def lisser(c):
        cs = np.cumsum(np.concatenate([np.full(k, c[0]), c, np.full(k, c[-1])]))
        m = (cs[k:] - cs[:-k]) / k
        return m[k // 2: k // 2 + len(c)]
    return np.array([lisser(c) for c in out])
L = niveaux()
fin = np.clip((DUREE - t) / 2.5, 0, 1)  # fondu final
L *= fin

def note(m): return 440 * 2 ** ((m - 69) / 12)
# Ré mineur : Dm - Bb - F - C (2 mesures chacun)
ACCORDS = [[50, 57, 62, 65, 69], [46, 58, 62, 65, 70], [41, 57, 60, 65, 69], [48, 55, 60, 64, 67]]
RACINES = [38, 34, 41, 36]
def accord_a(ti): return int(ti // (8 * TEMPS)) % 4

def scie(f, ph=0.0):
    p = (np.cumsum(f) / SR + ph) % 1.0
    return 2 * p - 1

# ------------------------------------------------------------- pad
idx = (t // (8 * TEMPS)).astype(int) % 4
pad = np.zeros(N)
for v in range(5):
    f = np.array([note(ACCORDS[i][v]) for i in range(4)])[idx]
    for det in (-0.12, 0.11):
        pad += scie(f * 2 ** (det / 12), rng.random()) * 0.06
# filtre passe-bas qui respire
sos = butter(2, 1400 / (SR / 2), 'low', output='sos'); pad = sosfilt(sos, pad)
pad *= 0.85 + 0.15 * np.sin(2 * np.pi * t / (8 * TEMPS))
# douceur aux changements d'accord
env_acc = np.minimum(1, ((t % (8 * TEMPS)) / 0.25)); pad *= 0.6 + 0.4 * env_acc

# ------------------------------------------------------------- arpège (doubles croches) - motif « pouls »
arp = np.zeros(N)
motif = [0, 2, 4, 2, 1, 3, 4, 3]
pas = TEMPS / 4
for n in range(int(DUREE / pas)):
    d = n * pas; a = int(d * SR)
    i = accord_a(d); m = ACCORDS[i][1 + motif[n % 8] % 4] + 12
    longueur = int(0.32 * SR); seg = np.arange(longueur) / SR
    f = note(m)
    s = (np.sign(np.sin(2 * np.pi * f * seg)) * 0.35 + np.sin(2 * np.pi * f * seg)) * np.exp(-seg * 14)
    accent = 1.0 if n % 4 == 0 else 0.7
    b = min(N, a + longueur); arp[a:b] += s[:b - a] * 0.11 * accent
arp = sosfilt(butter(2, 3200 / (SR / 2), 'low', output='sos'), arp)
# écho croisé (pointé)
ret = int(TEMPS * 0.75 * SR)
arp_g = arp.copy(); arp_d = arp.copy()
arp_d[ret:] += arp[:-ret] * 0.45; arp_g[2 * ret:] += arp[:-2 * ret] * 0.25

# ------------------------------------------------------------- kick + sidechain
kick = np.zeros(N); duck = np.ones(N)
lk = int(0.42 * SR); sk = np.arange(lk) / SR
fk = 45 + 85 * np.exp(-sk * 28)
kick_s = np.sin(2 * np.pi * np.cumsum(fk) / SR) * np.exp(-sk * 7.5) + 0.25 * rng.standard_normal(lk) * np.exp(-sk * 120)
for n in range(int(DUREE / TEMPS)):
    a = int(n * TEMPS * SR); b = min(N, a + lk)
    kick[a:b] += kick_s[:b - a] * 0.8
    dl = int(0.3 * SR); e = 1 - 0.55 * np.exp(-np.arange(dl) / SR * 9)
    bb = min(N, a + dl); duck[a:bb] = np.minimum(duck[a:bb], e[:bb - a])

# ------------------------------------------------------------- basse (croches)
basse = np.zeros(N)
lb = int(TEMPS / 2 * SR * 0.95); sb = np.arange(lb) / SR
for n in range(int(DUREE / (TEMPS / 2))):
    d = n * TEMPS / 2; a = int(d * SR); b = min(N, a + lb)
    f = note(RACINES[accord_a(d)])
    s = np.sin(2 * np.pi * f * sb) + 0.3 * np.sin(4 * np.pi * f * sb)
    s = np.tanh(s * 1.6) * np.minimum(1, sb / 0.008) * np.exp(-sb * 3)
    basse[a:b] += s[:b - a] * (0.32 if n % 2 else 0.22)
basse = sosfilt(butter(2, 400 / (SR / 2), 'low', output='sos'), basse)

# ------------------------------------------------------------- charleston
hats = np.zeros(N)
lh = int(0.06 * SR); sh = np.arange(lh) / SR
bruit = sosfilt(butter(2, 7000 / (SR / 2), 'high', output='sos'), rng.standard_normal(lh))
for n in range(int(DUREE / (TEMPS / 2))):
    a = int(n * TEMPS / 2 * SR); b = min(N, a + lh)
    v = 0.09 if n % 2 else 0.035
    hats[a:b] += (bruit * np.exp(-sh * 70))[:b - a] * v

# ------------------------------------------------------------- brillance (nappe aiguë)
bri = np.zeros(N)
for v in (2, 3, 4):
    f = np.array([note(ACCORDS[i][v] + 12) for i in range(4)])[idx]
    bri += np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.05 * (0.6 + 0.4 * np.sin(2 * np.pi * t / 3 + v))

# ------------------------------------------------------------- mixage musique
g = pad * L[0] * (0.55 + 0.45 * duck * (L[2] > 0.05) + 0.45 * (L[2] <= 0.05)) + bri * L[5]
gauche = g + arp_g * L[1] + kick * L[2] + basse * L[3] * duck + hats * L[4] * 0.8
droite = g + arp_d * L[1] + kick * L[2] + basse * L[3] * duck + hats * L[4] * 1.1

# ------------------------------------------------------------- effets
fx_g = np.zeros(N); fx_d = np.zeros(N)
def poser(sig, d, gain=1.0, pan=0.0):
    a = int(max(0, d) * SR); b = min(N, a + len(sig))
    if b <= a: return
    fx_g[a:b] += sig[:b - a] * gain * (1 - pan) ; fx_d[a:b] += sig[:b - a] * gain * (1 + pan)

def tap():
    l = int(0.05 * SR); s = np.arange(l) / SR
    c = np.sin(2 * np.pi * 2300 * s) * np.exp(-s * 160) * 0.5 + np.sin(2 * np.pi * 1150 * s) * np.exp(-s * 90) * 0.5
    c += sosfilt(butter(2, 3000 / (SR / 2), 'high', output='sos'), rng.standard_normal(l)) * np.exp(-s * 400) * 0.4
    return c
def glisse():
    l = int(0.42 * SR); s = np.arange(l) / SR
    n = rng.standard_normal(l); env = np.sin(np.pi * s / s[-1]) ** 2
    out = np.zeros(l)
    for i in range(0, l, 1024):
        fc = 900 + 3000 * (i / l)
        sos = butter(2, [fc * .7 / (SR / 2), min(.99, fc * 1.4 / (SR / 2))], 'band', output='sos')
        out[i:i + 1024] = sosfilt(sos, n[i:i + 1024])
    return out * env * 0.5 + np.sin(2 * np.pi * (600 + 500 * s / s[-1]) * s) * env * 0.08
def souffle(duree=0.75, montee=True):
    l = int(duree * SR); s = np.arange(l) / SR
    n = rng.standard_normal(l); out = np.zeros(l)
    for i in range(0, l, 512):
        u = i / l; fc = (250 + 3800 * u ** 1.5) if montee else (4000 - 3600 * u)
        sos = butter(2, [fc * .6 / (SR / 2), min(.99, fc * 1.6 / (SR / 2))], 'band', output='sos')
        out[i:i + 512] = sosfilt(sos, n[i:i + 512])
    env = np.sin(np.pi * np.clip(s / s[-1], 0, 1)) ** 1.5
    return out * env * 0.55
def impact():
    l = int(2.2 * SR); s = np.arange(l) / SR
    boom = np.sin(2 * np.pi * (38 + 60 * np.exp(-s * 9)) * s) * np.exp(-s * 2.2) * 0.9
    crash = sosfilt(butter(2, 2500 / (SR / 2), 'high', output='sos'), rng.standard_normal(l)) * np.exp(-s * 4.5) * 0.07
    shimmer = sum(np.sin(2 * np.pi * note(m) * s) for m in (74, 81, 86)) * np.exp(-s * 1.6) * 0.05
    return boom + crash + shimmer
def coeur():
    l = int(0.3 * SR); s = np.arange(l) / SR
    return np.sin(2 * np.pi * (50 + 40 * np.exp(-s * 30)) * s) * np.exp(-s * 14)

# battement de cœur au tracé du pouls (ouverture)
if film == 'teaser':
    for d in (0.55, 0.75): poser(coeur(), d, 0.8)
else:
    for d in (1.05, 1.32): poser(coeur(), d, 0.85)
# taps et glissés réels (seulement ceux qui sont à l'image)
vus = []
for e in R['gestes']:
    if any(abs(e['t'] - v) < 0.08 for v in vus): continue
    vus.append(e['t'])
    pan = -0.25 if e.get('appareil') == 't1' else 0.25
    if e['type'] == 'tap': poser(tap(), e['t'], 0.55, pan)
    elif e['type'] == 'swipe': poser(glisse(), e['t'], 0.6, pan)
for i, d in enumerate(R['transitions']):
    poser(souffle(0.8, montee=i % 2 == 0), d - 0.45, 0.42, -0.3 if i % 2 else 0.3)
for d in R['impacts']:
    poser(impact(), d - 0.02, 0.85)
    poser(souffle(1.6, True), d - 1.55, 0.35)

# ------------------------------------------------------------- réverbération (bus commun)
lr = int(2.4 * SR); sr_ = np.arange(lr) / SR
ir = rng.standard_normal(lr) * np.exp(-sr_ * 2.6); ir = sosfilt(butter(1, 5000 / (SR / 2), 'low', output='sos'), ir); ir /= np.abs(ir).sum() / 8
envoi_g = gauche * 0.25 + fx_g * 0.35; envoi_d = droite * 0.25 + fx_d * 0.35
rev_g = fftconvolve(envoi_g, ir)[:N] * 0.35; rev_d = fftconvolve(envoi_d, ir[::-1].copy() if False else ir)[:N] * 0.35

G = gauche * 0.9 + fx_g + rev_g; D = droite * 0.9 + fx_d + rev_d
st = np.stack([G, D], 1)
st = st[: int(DUREE * SR)]
st /= np.max(np.abs(st)) / 0.95
st = np.tanh(st * 1.25) / np.tanh(1.25)
wavfile.write(f'sortie/{film}-audio.wav', SR, (st * 32000).astype(np.int16))
print('audio', film, round(DUREE, 1), 's', len(vus), 'gestes')
