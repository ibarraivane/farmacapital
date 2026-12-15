"""Popurrí navideño tarareado para la pantalla del cliente de FarmaCapital.

Melodías tradicionales de dominio público (Jingle Bells 1857, Deck the Halls,
We Wish You a Merry Christmas y Noche de paz 1818), transcritas a mano.
Todo el sonido se sintetiza aquí: voz que tararea ("mmm"), caja de música,
colchón de acordes, bajo suave y cascabeles. Salida: WAV estéreo 44.1 kHz.
"""
import sys
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt

SR = 44100
rng = np.random.default_rng(7)

NOTAS = {"C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "F": 5, "F#": 6,
         "Gb": 6, "G": 7, "G#": 8, "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11}


def midi(n):
    if n == "R":
        return None
    nombre, oct_ = n[:-1], int(n[-1])
    return 12 * (oct_ + 1) + NOTAS[nombre]


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def env_adsr(n, a, r, s=1.0):
    e = np.ones(n) * s
    na, nr = min(int(a * SR), n), min(int(r * SR), n)
    if na:
        e[:na] = np.linspace(0, s, na) ** 1.5
    if nr:
        e[-nr:] *= np.linspace(1, 0, nr) ** 1.3
    return e


# ---------- instrumentos ----------
def lp(x, fc, orden=2):
    return sosfilt(butter(orden, fc, "low", fs=SR, output="sos"), x)


def bp(x, f1, f2, orden=2):
    return sosfilt(butter(orden, [f1, f2], "band", fs=SR, output="sos"), x)


def tarareo(linea, total_n, detune_cents=0.0, retraso=0.0):
    """Voz "mmm" legato: una sola fase continua con glissando entre notas."""
    f0 = np.zeros(total_n)
    amp = np.zeros(total_n)
    for (t0, dur, m) in linea:
        i0 = int((t0 + retraso) * SR)
        n = int(dur * SR)
        i1 = min(total_n, i0 + n)
        if i0 >= total_n:
            continue
        f0[i0:i1] = hz(m) * 2 ** (detune_cents / 1200)
        e = env_adsr(i1 - i0, 0.07, min(0.16, dur * 0.35), 1.0)
        amp[i0:i1] = np.maximum(amp[i0:i1], e)
    # rellena huecos de frecuencia para que el glissando no caiga a 0
    idx = np.nonzero(f0)[0]
    if not len(idx):
        return np.zeros(total_n)
    f0 = np.interp(np.arange(total_n), idx, f0[idx])
    # glissando suave (portamento ~45 ms)
    k = int(0.045 * SR)
    f0 = np.convolve(f0, np.ones(k) / k, mode="same")
    t = np.arange(total_n) / SR
    vib = 1 + 0.0042 * np.sin(2 * np.pi * 5.1 * t + 0.6) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.23 * t))
    fase = 2 * np.pi * np.cumsum(f0 * vib) / SR
    # armónicos con caída fuerte (labios cerrados) + formante nasal ~260 Hz
    y = np.zeros(total_n)
    for h in range(1, 9):
        fh = f0 * h
        peso = (1 / h ** 2.1) * (1 + 1.6 * np.exp(-((fh - 260) / 140) ** 2))
        peso *= np.where(fh > 1400, 0.15, 1.0)
        y += peso * np.sin(h * fase)
    aire = lp(rng.standard_normal(total_n), 900) * 0.012
    y = (y + aire) * lp(amp, 18, 1)
    return lp(y, 1800, 2)


def caja_musica(m, dur, vel=1.0):
    n = int((dur + 1.6) * SR)
    t = np.arange(n) / SR
    f = hz(m)
    y = (np.sin(2 * np.pi * f * t) * np.exp(-t * 2.6)
         + 0.35 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t * 4.5)
         + 0.12 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 9))
    y *= env_adsr(n, 0.003, 0.05)
    return y * vel


def colchon(notas, dur):
    n = int((dur + 0.6) * SR)
    t = np.arange(n) / SR
    y = np.zeros(n)
    for m in notas:
        f = hz(m)
        for d in (-4, 4):
            ff = f * 2 ** (d / 1200)
            y += np.sin(2 * np.pi * ff * t) + 0.18 * np.sin(2 * np.pi * 2 * ff * t)
    y *= env_adsr(n, 0.35, 0.6) / (len(notas) * 2)
    return lp(y, 1500)


def bajo(m, dur):
    n = int(min(dur, 1.2) * SR + 0.3 * SR)
    t = np.arange(n) / SR
    f = hz(m)
    y = (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t)) * np.exp(-t * 2.2)
    return y * env_adsr(n, 0.01, 0.12)


def cascabeles(dur=0.18):
    n = int(dur * SR)
    t = np.arange(n) / SR
    ruido = bp(rng.standard_normal(n), 5500, 11000)
    tintineo = sum(np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) for f in (6200, 7400, 8900, 10300))
    y = (0.7 * ruido + 0.06 * tintineo) * np.exp(-t * 26)
    return y * env_adsr(n, 0.002, 0.03)


# ---------- acordes ----------
def triada(nombre, base=52):
    raiz = NOTAS[nombre.rstrip("7m")]
    menor = nombre.endswith("m")
    sept = nombre.endswith("7")
    tercera = 3 if menor else 4
    notas = [raiz, raiz + tercera, raiz + 7] + ([raiz + 10] if sept else [])
    out = []
    for p in notas:
        m = base + ((p - base) % 12)
        out.append(m)
    return sorted(out)


def bajo_de(nombre):
    raiz = NOTAS[nombre.rstrip("7m")]
    return 36 + ((raiz - 36) % 12)


# ---------- canciones (dominio público) ----------
# Cada nota: (nombre, duración en tiempos). Acordes: (acorde, tiempos).
def p(s):
    out = []
    for tok in s.split():
        n, d = tok.split(":")
        out.append((n, float(d)))
    return out


JINGLE = dict(  # Sol mayor, estribillo
    bpm=118, compas=4, campanas=True, transp=-5,
    mel=p("B4:1 B4:1 B4:2 B4:1 B4:1 B4:2 B4:1 D5:1 G4:1.5 A4:0.5 B4:4 "
          "C5:1 C5:1 C5:1.5 C5:0.5 C5:1 B4:1 B4:1 B4:0.5 B4:0.5 B4:1 A4:1 A4:1 B4:1 A4:2 D5:2 "
          "B4:1 B4:1 B4:2 B4:1 B4:1 B4:2 B4:1 D5:1 G4:1.5 A4:0.5 B4:4 "
          "C5:1 C5:1 C5:1 C5:1 C5:1 B4:1 B4:1 B4:0.5 B4:0.5 D5:1 D5:1 C5:1 A4:1 G4:4"),
    acordes=p("G:4 G:4 G:4 G:4 C:4 G:4 A7:4 D7:4 G:4 G:4 G:4 G:4 C:4 G:4 D7:4 G:4"),
)

DECK = dict(  # Sol mayor
    bpm=108, compas=4, campanas=False, transp=-5,
    mel=p("D5:1.5 C5:0.5 B4:1 A4:1 G4:1 A4:1 B4:1 G4:1 A4:0.5 B4:0.5 C5:0.5 A4:0.5 B4:1.5 A4:0.5 G4:1 F#4:1 G4:2 "
          "D5:1.5 C5:0.5 B4:1 A4:1 G4:1 A4:1 B4:1 G4:1 A4:0.5 B4:0.5 C5:0.5 A4:0.5 B4:1.5 A4:0.5 G4:1 F#4:1 G4:2 "
          "A4:1.5 B4:0.5 C5:1 A4:1 B4:1.5 C5:0.5 D5:1 A4:1 B4:0.5 C#5:0.5 D5:1 E5:0.5 F#5:0.5 G5:1 F#5:1 E5:1 D5:2 "
          "D5:1.5 C5:0.5 B4:1 A4:1 G4:1 A4:1 B4:1 G4:1 E5:0.5 E5:0.5 E5:0.5 E5:0.5 D5:1.5 C5:0.5 B4:1 A4:1 G4:2"),
    acordes=p("G:4 G:2 D7:2 C:2 G:2 D7:2 G:2 G:4 G:2 D7:2 C:2 G:2 D7:2 G:2 "
              "D:4 G:2 D:2 D:2 A7:2 D:4 G:4 G:2 D7:2 C:2 G:2 D7:2 G:2"),
)

WISH = dict(  # Sol mayor, 3/4, dos vueltas
    bpm=132, compas=3, campanas=False, transp=-2,
    mel=p(("D4:1 G4:1 G4:0.5 A4:0.5 G4:0.5 F#4:0.5 E4:1 E4:1 E4:1 A4:1 A4:0.5 B4:0.5 A4:0.5 G4:0.5 "
           "F#4:1 D4:1 D4:1 B4:1 B4:0.5 C5:0.5 B4:0.5 A4:0.5 G4:1 E4:1 D4:0.5 D4:0.5 E4:1 A4:1 F#4:1 G4:2 ") * 2),
    acordes=p(("D:1 G:3 C:3 A7:3 D:3 B7:3 Em:3 C:2 D7:1 G:2 ") * 2),
)

NOCHE = dict(  # Do mayor, 6/8; tiempo = corchea
    bpm=150, compas=6, campanas=False, transp=0,
    mel=p("G4:3 A4:1 G4:2 E4:6 G4:3 A4:1 G4:2 E4:6 D5:4 D5:2 B4:6 C5:4 C5:2 G4:6 "
          "A4:4 A4:2 C5:3 B4:1 A4:2 G4:3 A4:1 G4:2 E4:6 A4:4 A4:2 C5:3 B4:1 A4:2 G4:3 A4:1 G4:2 E4:6 "
          "D5:4 D5:2 F5:3 D5:1 B4:2 C5:6 E5:6 C5:2 G4:2 E4:2 G4:3 F4:1 D4:2 C4:12"),
    acordes=p("C:24 G7:12 C:12 F:12 C:12 F:12 C:12 G7:12 C:12 C:6 G7:6 C:12"),
)


def render(song, voz=True, caja=True, oct_caja=12):
    seg_t = 60.0 / song["bpm"]
    tr = song["transp"]
    linea, t = [], 0.0
    for n, d in song["mel"]:
        m = midi(n)
        if m is not None:
            linea.append((t, d * seg_t * 0.97, m + tr))
        t += d * seg_t
    largo = t
    total_n = int((largo + 3.0) * SR)
    L = np.zeros(total_n)
    R = np.zeros(total_n)

    def poner(buf, x, t0, g):
        i0 = int(t0 * SR)
        i1 = min(len(buf), i0 + len(x))
        if i0 < len(buf):
            buf[i0:i1] += x[: i1 - i0] * g

    if voz:
        v1 = tarareo(linea, total_n)
        v2 = tarareo(linea, total_n, detune_cents=7, retraso=0.012)
        L += 0.55 * v1 + 0.35 * v2
        R += 0.35 * v1 + 0.55 * v2
    if caja:
        for k, (t0, d, m) in enumerate(linea):
            x = caja_musica(m + oct_caja, d, 0.9)
            pan = 0.35 if k % 2 else 0.65
            poner(L, x, t0, 0.10 * (1 - pan) * 2)
            poner(R, x, t0, 0.10 * pan * 2)
    t = 0.0
    for a, d in song["acordes"]:
        dur = d * seg_t
        c = colchon([m + tr for m in triada(a)], dur)
        poner(L, c, t, 0.16)
        poner(R, c, t + 0.01, 0.16)
        b = bajo(bajo_de(a) + tr, dur)
        poner(L, b, t, 0.22)
        poner(R, b, t, 0.22)
        if song["compas"] == 4 and d >= 4:
            poner(L, bajo(bajo_de(a) + tr + 7, dur / 2), t + 2 * seg_t, 0.12)
            poner(R, bajo(bajo_de(a) + tr + 7, dur / 2), t + 2 * seg_t, 0.12)
        t += dur
    if song["campanas"]:
        tt = 0.0
        while tt < largo:
            for off, g in ((0, 1.0), (0.5, 0.55)):
                x = cascabeles()
                poner(L, x, tt + off * seg_t, 0.05 * g)
                poner(R, x, tt + off * seg_t + 0.008, 0.05 * g)
            tt += seg_t
    return np.stack([L, R]), largo


def reverb(x, seg=1.7, mezcla=0.22):
    n = int(seg * SR)
    t = np.arange(n) / SR
    ir_l = rng.standard_normal(n) * np.exp(-t * 6.5 / seg)
    ir_r = rng.standard_normal(n) * np.exp(-t * 6.5 / seg)
    ir_l, ir_r = lp(ir_l, 4500), lp(ir_r, 4500)
    ir_l /= np.sqrt(np.sum(ir_l ** 2))
    ir_r /= np.sqrt(np.sum(ir_r ** 2))
    wl = fftconvolve(x[0], ir_l)[: x.shape[1]]
    wr = fftconvolve(x[1], ir_r)[: x.shape[1]]
    return np.stack([x[0] * (1 - mezcla) + wl * mezcla * 0.9, x[1] * (1 - mezcla) + wr * mezcla * 0.9])


def main(salida):
    plan = [
        (JINGLE, dict(voz=True, caja=True)),
        (DECK, dict(voz=True, caja=True)),
        (WISH, dict(voz=True, caja=True)),
        (NOCHE, dict(voz=True, caja=False)),
        (JINGLE, dict(voz=False, caja=True, oct_caja=12)),  # vuelta solo caja de música
    ]
    partes = []
    for song, kw in plan:
        audio, largo = render(song, **kw)
        corte = int((largo + 1.2) * SR)
        audio = audio[:, :corte]
        fade = int(0.9 * SR)
        audio[:, -fade:] *= np.linspace(1, 0, fade)
        partes.append(audio)
        partes.append(np.zeros((2, int(0.8 * SR))))
    mezcla = np.concatenate(partes, axis=1)
    mezcla = reverb(mezcla)
    mezcla = lp(mezcla, 9000)
    pico = np.max(np.abs(mezcla))
    mezcla = mezcla / pico * 0.89
    import wave
    pcm = (mezcla.T * 32767).astype(np.int16)
    with wave.open(salida, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print(f"{salida}: {mezcla.shape[1] / SR:.1f} s")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "navidad.wav")
