/**
 * Outer sound shell — a spherical educational layer beyond the Classical smoke.
 * Three blending regions: Primitive Sounds, Melodies, Music Theory.
 * Pure data (no three.js). All nodes are free educational readings.
 */
import { fibonacciSphere } from './genreBall.ts'

/** Mid-radius: completely engulfs the Classical shell (r≈1400) with open space between. */
export const OUTER_SHELL_RADIUS = 2480
/** Half thickness of the outer smoke band. */
export const OUTER_SHELL_HALF = 160

export type OuterRegionId = 'primitive' | 'melodies' | 'theory'

export type OuterRegion = {
  id: OuterRegionId
  name: string
  kicker: string
  color: number
  dir: [number, number, number]
}

export type PhilLink = {
  label: string
  /** Philosophy-tab section id (`phil-${section}`) or `phil-web`. */
  section?: string
  /** Philosophy Web deep-read id. */
  webId?: string
}

export type OuterNode = {
  id: string
  name: string
  regionId: OuterRegionId
  color: number
  dir: [number, number, number]
  cue: string
  kicker: string
  reading: string
  links: PhilLink[]
}

export type MelodyPath = {
  id: string
  name: string
  nodeId: string
  color: number
  /** Pitch offsets in scale degrees along the path (for the 3D contour). */
  degrees: number[]
}

const REGION_SRC: [OuterRegionId, string, string, number][] = [
  ['primitive', 'Primitive Sounds', 'Body, weather, and the first instruments', 0xe0c48a],
  ['melodies', 'Melodies', 'How a tune rises, repeats, and returns', 0x8fd4ff],
  ['theory', 'Music Theory', 'Scales, ratios, pulse, and tuning', 0xc4b5fd],
]

const REGION_DIRS = fibonacciSphere(REGION_SRC.length, 1)

export const OUTER_REGIONS: OuterRegion[] = REGION_SRC.map(([id, name, kicker, color], i) => ({
  id, name, kicker, color, dir: REGION_DIRS[i],
}))

export const OUTER_REGION_BY_ID: Record<OuterRegionId, OuterRegion> = {
  primitive: OUTER_REGIONS[0],
  melodies: OUTER_REGIONS[1],
  theory: OUTER_REGIONS[2],
}

function norm(v: [number, number, number]): [number, number, number] {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

function h01(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return ((h >>> 0) % 100000) / 100000
}

function nodeDir(id: string, region: OuterRegion, spread: number): [number, number, number] {
  const j = (k: string) => (h01(id + k) - 0.5) * spread
  return norm([region.dir[0] + j('x'), region.dir[1] + j('y'), region.dir[2] + j('z')])
}

type NodeSeed = {
  id: string
  name: string
  regionId: OuterRegionId
  cue: string
  kicker: string
  reading: string
  links: PhilLink[]
}

const SEEDS: NodeSeed[] = [
  {
    id: 'heartbeat',
    name: 'Heartbeat',
    regionId: 'primitive',
    cue: 'heartbeat',
    kicker: 'Primitive Sounds · Body',
    reading: `
      <p>Before melody or meter, the body already keeps time. A resting heart is a slow, slightly uneven drum: two close pulses, then a rest. Infants hear that rhythm in the womb; lullabies often sit near that tempo because the nervous system already trusts it.</p>
      <p>Vibration reaches us as pressure on skin, bone, and the inner ear. Low pulses are felt in the chest as much as heard. That is why a kick drum or a distant thunderclap can startle the breath — the body treats strong rhythm as a physical event, not only a musical one.</p>
      <p>Philosophers of embodiment argue that we understand pulse by covertly moving with it. Tempo is not an abstract number; it is a rate the muscles can join.</p>
    `,
    links: [
      { label: 'How music is heard', section: 'perception' },
      { label: 'Embodied cognition', webId: 'embodied' },
      { label: 'Philosophy Web', section: 'phil-web' },
    ],
  },
  {
    id: 'breath',
    name: 'Breath',
    regionId: 'primitive',
    cue: 'breath',
    kicker: 'Primitive Sounds · Body',
    reading: `
      <p>Breath is the first instrument. Phrase length in song still follows how long a singer can comfortably exhale. Wind instruments are breath made audible: a column of air, shaped by lips, reed, or edge.</p>
      <p>Slow breathing lowers arousal; sudden gasps raise it. Music borrows both. A held note is a held breath; a rest is a shared inhale before the next phrase.</p>
      <p>Many contemplative traditions treat tone and breath as one practice — chant that lengthens the out-breath, or flute playing that trains attention on the air itself.</p>
    `,
    links: [
      { label: 'Perception and the body', section: 'perception' },
      { label: 'Phenomenology of listening', webId: 'phenomenology' },
    ],
  },
  {
    id: 'footsteps',
    name: 'Footsteps',
    regionId: 'primitive',
    cue: 'footsteps',
    kicker: 'Primitive Sounds · Body',
    reading: `
      <p>Walking is a metronome we carry. Two feet make a binary pulse; a limp or a dance makes syncopation. Processional music, marches, and much popular groove sit near walking or running tempos because the legs already know those rates.</p>
      <p>Footsteps also locate us in space: hard stone, soft earth, a wooden floor. Timbre of impact is early information about the world. Rhythm, here, is geography.</p>
      <p>When a group walks in step, separate bodies become one moving sound. That social lock is older than notation.</p>
    `,
    links: [
      { label: 'Embodied groove', webId: 'embodied' },
      { label: 'Core theory map', section: 'theory-basics' },
    ],
  },
  {
    id: 'rain',
    name: 'Rain',
    regionId: 'primitive',
    cue: 'rain',
    kicker: 'Primitive Sounds · Weather',
    reading: `
      <p>Rain is granular sound: thousands of tiny impacts that the ear fuses into a texture. Density, roof material, and distance change the color. Composers and field recordists treat rain as a natural study in noise, rhythm without a downbeat, and calm attention.</p>
      <p>Weather sounds matter emotionally because they signal shelter or exposure. Soft rain can soothe; a sudden downpour can alarm. Music that imitates rain borrows that felt climate.</p>
      <p>Listening to rain is also a lesson in auditory scene analysis: we can hear one drop, or the whole shower, depending on how we aim attention.</p>
    `,
    links: [
      { label: 'How music is heard', section: 'perception' },
      { label: 'Phenomenology', webId: 'phenomenology' },
    ],
  },
  {
    id: 'thunder',
    name: 'Thunder',
    regionId: 'primitive',
    cue: 'thunder',
    kicker: 'Primitive Sounds · Weather',
    reading: `
      <p>Thunder is a pressure wave large enough to shake the body. The delay after lightning teaches distance. The rumble’s low energy is felt in the ribs — a reminder that sound is mechanical force traveling through air.</p>
      <p>Across cultures, thunder has been a voice of gods, ancestors, or the sky’s anger. Drums later borrowed that authority: a struck membrane can summon the same awe without the storm.</p>
      <p>Aesthetically, thunder is the sublime — beauty mixed with fear. Romantic and modern music still chase that scale with timpani, bass, and sudden dynamic cliffs.</p>
    `,
    links: [
      { label: 'Ancient ritual and cosmos', section: 'ancient' },
      { label: 'Schopenhauer and the sublime will', webId: 'schopenhauer' },
    ],
  },
  {
    id: 'wind',
    name: 'Wind',
    regionId: 'primitive',
    cue: 'wind',
    kicker: 'Primitive Sounds · Weather',
    reading: `
      <p>Wind is filtered noise: air rushing past edges, leaves, and hollows. Pitch appears when a cavity or a reed starts to resonate — the same physics as a flute. Aeolian harps made that accident into an instrument.</p>
      <p>Wind has no steady beat, so it teaches a different kind of time: gusts, lulls, and long envelopes. Ambient music often borrows that unhurried weather.</p>
      <p>Because wind is invisible, it trained early listeners to trust hearing as knowledge of unseen motion.</p>
    `,
    links: [
      { label: 'Perception', section: 'perception' },
      { label: 'Paleolithic origins', webId: 'paleolithic' },
    ],
  },
  {
    id: 'bird-calls',
    name: 'Bird calls',
    regionId: 'primitive',
    cue: 'birds',
    kicker: 'Primitive Sounds · Living world',
    reading: `
      <p>Bird song is pitch contour used as identity and territory. Motifs repeat, transpose, and answer one another — a wild cousin of melody. Many human tunes imitate those arcs: rising calls, falling sighs, short repeated cells.</p>
      <p>Hearing a species by its call is pattern recognition. Music trains a similar skill: we recognize a theme even when the key or instrument changes, because contour survives.</p>
      <p>Philosophers of music have long asked whether birds “make music.” Whether or not we grant them art, they show that organized sound is a biological strategy, not only a human luxury.</p>
    `,
    links: [
      { label: 'Melody and form', section: 'theory-basics' },
      { label: 'Formalism: sounding form', webId: 'formalism' },
    ],
  },
  {
    id: 'human-voice',
    name: 'Human voice',
    regionId: 'primitive',
    cue: 'voice',
    kicker: 'Primitive Sounds · Voice',
    reading: `
      <p>The voice carries pitch, rhythm, and a person’s identity in one stream. Vowels are resonant filters; consonants are noise and stops. Before instruments, the voice already sang, called, mourned, and coordinated work.</p>
      <p>We are exquisitely tuned to vocal emotion: a tightened throat, a smile in the tone, a cry. Music borrows that channel. Even instrumental lines are often heard as singing because the ear looks for a vocal gesture.</p>
      <p>Memory clings to voices. A parent’s song, a protest chant, a national anthem — identity travels as timbre and contour, not only as words.</p>
    `,
    links: [
      { label: 'Expression and feeling', webId: 'expressionism' },
      { label: 'Confucian ritual song', webId: 'confucian' },
    ],
  },
  {
    id: 'clapping',
    name: 'Clapping',
    regionId: 'primitive',
    cue: 'clap',
    kicker: 'Primitive Sounds · Hands',
    reading: `
      <p>Clapping is percussion with no tool but the body. It marks approval, keeps a work song, and teaches pulse to children. Because every pair of hands is slightly late or early, a crowd’s clap becomes a living groove rather than a machine click.</p>
      <p>Steve Reich’s <em>Clapping Music</em> showed how two identical patterns, shifted by one beat, generate a whole form. The lesson is old: repetition plus a small difference is already composition.</p>
      <p>Clapping also binds a group. Shared impact is a social signal — we are here, together, on this beat.</p>
    `,
    links: [
      { label: 'Rhythm and meter', section: 'theory-basics' },
      { label: 'Embodied cognition', webId: 'embodied' },
    ],
  },
  {
    id: 'stones',
    name: 'Stones',
    regionId: 'primitive',
    cue: 'stones',
    kicker: 'Primitive Sounds · Earth',
    reading: `
      <p>Struck stones are among the oldest instruments: lithophones, ringing rocks, and simple paired pebbles. Pitch depends on size, density, and how freely the stone can vibrate. Early makers learned acoustics by listening, not by formula.</p>
      <p>Stone tools also made rhythm — knapping, grinding grain, building. Work sound and music were neighbors. A ringing stone turns labor’s impact into a tone that can be repeated on purpose.</p>
      <p>The overtone color of stone is inharmonic compared with a string, which is why lithophones sound ancient and glassy. Timbre remembers the material.</p>
    `,
    links: [
      { label: 'Ancient origins', section: 'ancient' },
      { label: 'Paleolithic sound', webId: 'paleolithic' },
    ],
  },
  {
    id: 'early-drums',
    name: 'Early drums',
    regionId: 'primitive',
    cue: 'drums',
    kicker: 'Primitive Sounds · First instruments',
    reading: `
      <p>A drum is a stretched skin or a hollow log that stores a strike and releases it as a tone. Drums carry over distance, mark ceremony, and entrain dancers. Many societies treated drumming as speech, warning, or prayer — rhythm with meaning beyond entertainment.</p>
      <p>Because drums couple to the body, they regulate groups: rowers, soldiers, worshippers. Pulse becomes a shared clock. That is social technology as much as art.</p>
      <p>Later drum kits and electronic kicks inherit the same job: put the beat where the body can find it.</p>
    `,
    links: [
      { label: 'Ritual and the first scales', section: 'ancient' },
      { label: 'Folk memory', webId: 'folk' },
    ],
  },
  {
    id: 'flutes',
    name: 'Flutes',
    regionId: 'primitive',
    cue: 'flute',
    kicker: 'Primitive Sounds · First instruments',
    reading: `
      <p>Bone and ivory flutes from the Upper Paleolithic show that humans shaped air into pitch tens of thousands of years ago. Finger holes divide a tube; shorter air columns sound higher. Melody became portable.</p>
      <p>A flute’s tone is close to a sine with breath noise — intimate, almost vocal. That is why flutes so often stand for longing, birds, or the soul’s thin line.</p>
      <p>Making a flute is applied physics: length, bore, and embouchure. Theory later named what makers already heard.</p>
    `,
    links: [
      { label: 'Ancient times', section: 'ancient' },
      { label: 'Paleolithic era', webId: 'paleolithic' },
    ],
  },
  {
    id: 'chanting',
    name: 'Chanting',
    regionId: 'primitive',
    cue: 'chant',
    kicker: 'Primitive Sounds · Voice together',
    reading: `
      <p>Chant is speech stretched into tone and shared by many mouths. It holds text in memory, slows attention, and makes a group breathe as one. Sacred chant, work chant, and protest chant all use repetition so the words can outlast a single speaker.</p>
      <p>Because chant sits between speech and song, it shows that music’s power is not only harmony — it is coordinated time and shared meaning.</p>
      <p>From Vedic recitation to Gregorian lines to contemporary protest, chant carries identity: who we are is partly what we are willing to sound together.</p>
    `,
    links: [
      { label: 'Medieval sacred lines', section: 'medieval' },
      { label: 'Confucian ritual music', webId: 'confucian' },
      { label: 'Platonic modes and character', webId: 'platonic' },
    ],
  },
  {
    id: 'contour',
    name: 'Rise and fall',
    regionId: 'melodies',
    cue: 'contour',
    kicker: 'Melodies · Contour',
    reading: `
      <p>Contour is the shape of a tune: up, down, arch, or wave. Listeners remember contour even when exact intervals blur. A rising line often feels like effort or hope; a falling line like rest or sigh — tendencies, not laws, trained by speech and song.</p>
      <p>Follow the glowing path beside this node. Height in space stands for pitch. The eye can trace what the ear already does: watch a melody climb, crest, and settle.</p>
      <p>Speech intonation is contour too. Questions rise in many languages; statements fall. Melody borrows that bodily grammar, then stretches it past words.</p>
    `,
    links: [
      { label: 'Core theory concepts', section: 'theory-basics' },
      { label: 'Formalism: tonally moving forms', webId: 'formalism' },
    ],
  },
  {
    id: 'repetition',
    name: 'Repetition',
    regionId: 'melodies',
    cue: 'repetition',
    kicker: 'Melodies · Return',
    reading: `
      <p>Repetition makes sound memorable. A phrase heard twice becomes a unit; heard many times, it becomes a hook or a ritual. Pleasure lives in recognition — the mind confirming a pattern it just learned.</p>
      <p>Too much sameness dulls; too little prevents form. Music lives in the middle: repeat, vary, return. Folk songs, mantras, and pop choruses all trust this economy of memory.</p>
      <p>The looping path near this node is a visual ostinato. Walk it with your eyes; the ear’s version is the short repeating figure you can play.</p>
    `,
    links: [
      { label: 'How expectation shapes hearing', section: 'perception' },
      { label: 'Minimalism and pulse', webId: 'formalism' },
    ],
  },
  {
    id: 'motif',
    name: 'Motif',
    regionId: 'melodies',
    cue: 'motif',
    kicker: 'Melodies · Cell',
    reading: `
      <p>A motif is a short musical idea — a few notes that can be sequenced, inverted, stretched, or whispered in another voice. Beethoven’s four-note fate figure is famous; folk and jazz heads work the same way at smaller scale.</p>
      <p>Motifs give music identity. We recognize a person by a gesture; we recognize a piece by a cell. Development is storytelling with that cell.</p>
      <p>The short glowing figure by this node is a motif you can see: compact, repeatable, ready to travel along a longer path.</p>
    `,
    links: [
      { label: 'Form and development', section: 'theory-basics' },
      { label: 'Classical practice', webId: 'classical' },
    ],
  },
  {
    id: 'tension-release',
    name: 'Tension & release',
    regionId: 'melodies',
    cue: 'tension',
    kicker: 'Melodies · Expectation',
    reading: `
      <p>Tension is expectation held open: a leading tone that wants the tonic, a dissonance that wants to resolve, a drum fill that wants the downbeat. Release is the arrival the body has been predicting.</p>
      <p>Without tension, music can feel static; without release, it can feel cruel. Composers pace the delay. Too early, and the cadence is cheap; too late, and the listener aches.</p>
      <p>This is emotional physics. The path here climbs into a bright peak, hangs, then falls home — a picture of desire and rest.</p>
    `,
    links: [
      { label: 'Harmony and progression', section: 'theory-basics' },
      { label: 'Expression of feeling', webId: 'expressionism' },
    ],
  },
  {
    id: 'call-response',
    name: 'Call and response',
    regionId: 'melodies',
    cue: 'call',
    kicker: 'Melodies · Dialogue',
    reading: `
      <p>Call and response is conversation in sound: one voice proposes, another answers. It lives in work songs, liturgical chant, blues, jazz trading, and crowd cheers. The form teaches listening — you cannot answer what you did not hear.</p>
      <p>The two paths by this node face each other. One phrase arcs out; the second returns a related shape. Space between them is the silence where the answer is awaited.</p>
      <p>Socially, call and response distributes authorship. The song belongs to the exchange, not only to the first singer. Identity here is plural.</p>
    `,
    links: [
      { label: 'Texture and dialogue', section: 'theory-basics' },
      { label: 'Jazz as conversation', webId: 'jazz' },
      { label: 'Folk communal song', webId: 'folk' },
    ],
  },
  {
    id: 'scales',
    name: 'Scales',
    regionId: 'theory',
    cue: 'scales',
    kicker: 'Music Theory · Collections',
    reading: `
      <p>A scale is an ordered collection of pitches used as a melody’s palette. The familiar major scale is one choice among many: pentatonic sets, blues collections, maqam and raga families, and countless local tunings.</p>
      <p>Scales are not cages; they are habits of expectation. Once the ear learns a collection, a note outside it feels like color or like error, depending on style.</p>
      <p>Play the demonstration: a slow ascent and descent. Watch how “home” is the pitch the others lean toward.</p>
    `,
    links: [
      { label: 'Core theory map', section: 'theory-basics' },
      { label: 'Ancient scales and ritual', section: 'ancient' },
    ],
  },
  {
    id: 'modes',
    name: 'Modes',
    regionId: 'theory',
    cue: 'modes',
    kicker: 'Music Theory · Color',
    reading: `
      <p>Modes are scales with a characteristic pattern of steps — Dorian’s raised sixth, Mixolydian’s lowered seventh, and so on. The same notes can feel different when a different pitch is treated as home.</p>
      <p>Greek and medieval writers tied modes to ethos: some bright, some grave. Modern listeners still hear modal color in folk song, jazz, and film, even when the old ethical claims are treated as metaphor.</p>
      <p>Plato feared that modes shape character. Whether or not we accept that politics, we can hear that mode changes mood.</p>
    `,
    links: [
      { label: 'Platonic modes', webId: 'platonic' },
      { label: 'Theory toolkit', section: 'theory-basics' },
    ],
  },
  {
    id: 'intervals',
    name: 'Intervals',
    regionId: 'theory',
    cue: 'intervals',
    kicker: 'Music Theory · Distance',
    reading: `
      <p>An interval is the distance between two pitches. Unison and octave feel like sameness at a new height; the fifth feels open and stable; the semitone can bite. Melody is a path of intervals; harmony is intervals stacked in time.</p>
      <p>Interval names (third, fifth, seventh) count letter names; cents and ratios measure the actual acoustic gap. Both views matter: one is musical grammar, the other is physics.</p>
      <p>Play the demonstration to hear small steps versus leaps. Contour tells the direction; interval tells how far.</p>
    `,
    links: [
      { label: 'Pitch and interval', section: 'theory-basics' },
      { label: 'Pythagorean ratios', webId: 'pythagorean' },
    ],
  },
  {
    id: 'harmony',
    name: 'Harmony',
    regionId: 'theory',
    cue: 'harmony',
    kicker: 'Music Theory · Together',
    reading: `
      <p>Harmony is simultaneous sound: intervals and chords, and the way they move. Consonance and dissonance are partly acoustic (beating, harmonicity) and partly cultural (what a tradition treats as rest).</p>
      <p>A triad is three notes that imply a home. Progressions are journeys away from home and back. Jazz extends the stack; drones refuse to leave; some musics think in lines more than chords.</p>
      <p>Harmony is social too — voices agreeing, colliding, and resolving. The demonstration plays a simple cadence so you can hear tension settle.</p>
    `,
    links: [
      { label: 'Harmony and progression', section: 'theory-basics' },
      { label: 'Common-practice tonality', section: 'common-practice' },
    ],
  },
  {
    id: 'rhythm',
    name: 'Rhythm',
    regionId: 'theory',
    cue: 'rhythm',
    kicker: 'Music Theory · Time',
    reading: `
      <p>Rhythm is patterned time: pulse, meter, grouping, and the expressive push against the grid. Meter is the expected cycle (often 2, 3, or 4); groove is how players sit on, ahead of, or behind that cycle.</p>
      <p>Polyrhythm layers different cycles at once — common in many African and diasporic traditions. Syncopation accents the unexpected part of the beat and invites the body to fill the gap.</p>
      <p>Play the demonstration: a steady pulse, then a syncopated answer. Notice how the second pattern makes you lean forward.</p>
    `,
    links: [
      { label: 'Rhythm and meter', section: 'theory-basics' },
      { label: 'Embodied groove', webId: 'embodied' },
    ],
  },
  {
    id: 'overtones',
    name: 'Overtone series',
    regionId: 'theory',
    cue: 'overtones',
    kicker: 'Music Theory · Spectrum',
    reading: `
      <p>A vibrating string or air column rarely sounds one frequency. It sounds a fundamental plus overtones at roughly 2×, 3×, 4×, 5×… That series is why a single note already contains octaves, fifths, and thirds.</p>
      <p>Timbre is the recipe of those partials. A flute is nearly pure; a brass blast is rich. Harmony grew, in part, by treating intervals already hidden inside one tone as chords we can hear apart.</p>
      <p>The demonstration stacks partials one by one so you can hear a tone become a chord of itself.</p>
    `,
    links: [
      { label: 'Perception and acoustics', section: 'perception' },
      { label: 'Pythagorean number', webId: 'pythagorean' },
    ],
  },
  {
    id: 'pythagoras',
    name: 'Pythagoras',
    regionId: 'theory',
    cue: 'pythagoras',
    kicker: 'Music Theory · Ratio',
    reading: `
      <p>Pythagorean tradition treated the octave as 2:1, the fifth as 3:2, and the fourth as 4:3. Harmony became audible arithmetic. Tuning by stacking pure fifths builds a scale of elegant ratios — and a famous leftover comma when the circle almost, but not quite, closes.</p>
      <p>The philosophical leap was large: if consonance is number, then cosmos, soul, and instrument might share one order. Boethius later named those layers <em>musica mundana</em>, <em>humana</em>, and <em>instrumentalis</em>.</p>
      <p>Play the fifth and octave. The demonstration uses those simple ratios so the ear can meet the old claim directly.</p>
    `,
    links: [
      { label: 'Pythagorean philosophy', webId: 'pythagorean' },
      { label: 'Ancient cosmos and scales', section: 'ancient' },
    ],
  },
  {
    id: 'spheres',
    name: 'Music of the spheres',
    regionId: 'theory',
    cue: 'spheres',
    kicker: 'Music Theory · Cosmos',
    reading: `
      <p>The music of the spheres is the idea that planets and stars, moving in proportion, produce a harmony too vast or too constant for ordinary ears. It is cosmology wearing musical clothes: order as consonance.</p>
      <p>Kepler later recast the dream with elliptical orbits and planetary “songs.” Modern astronomy does not hear those tones, yet the metaphor survives whenever we speak of orbital resonance or of a well-tuned life.</p>
      <p>Stand in this outer shell and the metaphor becomes spatial: you are inside nested spheres of sound — body, genre, history, and theory — listening for the ratios that hold them.</p>
    `,
    links: [
      { label: 'Pythagorean cosmos', webId: 'pythagorean' },
      { label: 'Philosophy Web', section: 'phil-web' },
      { label: 'Why a galaxy for music?', section: 'why-galaxy' },
    ],
  },
  {
    id: 'tuning',
    name: 'Tuning systems',
    regionId: 'theory',
    cue: 'tuning',
    kicker: 'Music Theory · Temperament',
    reading: `
      <p>Tuning is a choice about which intervals stay pure and which must compromise. Just intonation keeps simple ratios sweet in one key. Pythagorean tuning stacks fifths. Twelve-tone equal temperament splits the octave into equal semitones so every key is equally usable — at the cost of slightly impure thirds and fifths.</p>
      <p>Other cultures divide pitch differently: slendro and pelog, maqam microtones, raga shruti. There is no single natural keyboard hiding in physics; there are families of useful compromises.</p>
      <p>The demonstration plays a pure fifth, then an equal-tempered fifth, then a beating pair — so you can hear why tuners listen for stillness.</p>
    `,
    links: [
      { label: 'Pythagorean ratios', webId: 'pythagorean' },
      { label: 'Theory toolkit', section: 'theory-basics' },
    ],
  },
]

const SPREAD: Record<OuterRegionId, number> = {
  primitive: 0.72,
  melodies: 0.55,
  theory: 0.62,
}

export const OUTER_NODES: OuterNode[] = SEEDS.map((s) => {
  const region = OUTER_REGION_BY_ID[s.regionId]
  return {
    ...s,
    color: region.color,
    dir: nodeDir(s.id, region, SPREAD[s.regionId]),
  }
})

export const OUTER_NODE_BY_ID: Record<string, OuterNode> = Object.fromEntries(
  OUTER_NODES.map((n) => [n.id, n]),
)

export const MELODY_PATHS: MelodyPath[] = [
  { id: 'path-contour', name: 'Contour arch', nodeId: 'contour', color: 0x9ad8ff, degrees: [0, 2, 4, 7, 9, 7, 4, 2, 0] },
  { id: 'path-repetition', name: 'Repeating cell', nodeId: 'repetition', color: 0xb8c8ff, degrees: [0, 2, 4, 2, 0, 2, 4, 2, 0, 2, 4, 2] },
  { id: 'path-motif', name: 'Motif figure', nodeId: 'motif', color: 0x7af0ff, degrees: [0, 0, 3, 0, 5, 3, 0] },
  { id: 'path-tension', name: 'Tension and home', nodeId: 'tension-release', color: 0xd4c4ff, degrees: [0, 2, 4, 5, 7, 11, 12, 11, 7, 4, 0] },
  { id: 'path-call', name: 'Call', nodeId: 'call-response', color: 0xa8e8ff, degrees: [0, 4, 7, 4, 2] },
  { id: 'path-response', name: 'Response', nodeId: 'call-response', color: 0xc8b8ff, degrees: [2, 0, -1, 0, 2, 4] },
]

export function outerNodeMatches(q: string): OuterNode[] {
  const s = q.trim().toLowerCase()
  if (s.length < 2) return []
  return OUTER_NODES.filter(
    (n) =>
      n.name.toLowerCase().includes(s) ||
      n.id.includes(s) ||
      OUTER_REGION_BY_ID[n.regionId].name.toLowerCase().includes(s),
  ).slice(0, 6)
}

export function outerRegionMatches(q: string): OuterRegion | null {
  const s = q.trim().toLowerCase()
  if (s.length < 3) return null
  return (
    OUTER_REGIONS.find((r) => r.name.toLowerCase().includes(s) || r.id.startsWith(s)) ??
    (s.includes('primitive') || s.includes('melody') || s.includes('melodies') || s.includes('theory') || s.includes('sound')
      ? OUTER_REGIONS.find((r) =>
          (s.includes('primitive') && r.id === 'primitive') ||
          ((s.includes('melody') || s.includes('melodies')) && r.id === 'melodies') ||
          (s.includes('theory') && r.id === 'theory') ||
          (s.includes('sound') && r.id === 'primitive'),
        ) ?? OUTER_REGIONS[0]
      : null)
  )
}
