// Spillets faste regler. De er ens for alle bots og kan ikke ændres af en bot.
// Serveren bruger sin egen kopi af denne fil. En ændring på din maskine gælder altså ikke hos andre.
export const freeze = (o) => {
  Object.values(o).forEach((v) => v && typeof v === 'object' && freeze(v));
  return Object.freeze(o);
};

export const RULES = freeze({
  hp: 100, // alle starter med det samme, og ingen kan få mere
  radius: 0.5, // alle er lige lette at ramme
  size: { high: 2, wide: 1.8 }, // alle kroppe bliver præcis så store, uanset design
  turn: 7, // så hurtigt kan alle dreje sig, radianer i sekundet
  view: 45, // så langt kan alle se, meter
  fov: 2.4, // synsvinkel, radianer
  near: 5, // så tæt på mærker man andre hele vejen rundt
  hear: 60, // så langt væk kan skud høres
  medkit: { heal: 40, time: 2.5, max: 3, speed: 2 },
  slots: 2, // våben ud over pistolen
  reach: 1.8, // så langt kan man samle op
  points: 10, // point at købe evner for
  maxBots: 16,
  tick: 1 / 32,
  think: 2, // en bot tænker hvert andet tick, altså 16 gange i sekundet
  fallTime: 3.5,
  score: { outlive: 1, kill: 2 },
  // Ingen må campe. Bliver man inden for r meter i mere end time sekunder, koster det HP hvert sekund, til man flytter sig.
  // Det gælder ikke, når stormens ring er så lille, at der ikke er plads til at flytte sig.
  camp: { r: 5, warn: 5, time: 8, damage: 5, ring: 8 },
  // Evner, der sætter noget på banen, virker først wait sekunder efter landing og kun inden for reach meter fra ens egen bot.
  spawn: { wait: 5, reach: 4 },
  // Ting på jorden ligger tilfældige steder i hver runde med mindst så mange meter imellem sig, hvis der er plads.
  apart: 4,
});

// Alt her er faste tal. Der er ingen procenter og intet, der ganger skade, HP eller fart op eller ned.

// Skaden hører til våbnet. Ingen bot, evne eller bevægelse kan ændre den.
export const WEAPONS = freeze({
  pistol: { name: 'Pistol', damage: 12, rate: 3.3, mag: 12, reload: 1.2, speed: 45, range: 34, spread: 0.02, pellets: 1, reserve: Infinity },
  smg: { name: 'Maskinpistol', damage: 8, rate: 10, mag: 30, reload: 1.7, speed: 50, range: 30, spread: 0.07, pellets: 1, reserve: 90 },
  shotgun: { name: 'Haglgevær', damage: 9, rate: 1.1, mag: 5, reload: 2.3, speed: 42, range: 15, spread: 0.13, pellets: 7, reserve: 20 },
  rifle: { name: 'Riffel', damage: 17, rate: 5, mag: 24, reload: 2.1, speed: 70, range: 50, spread: 0.025, pellets: 1, reserve: 72 },
  sniper: { name: 'Snigskytteriffel', damage: 40, rate: 0.6, mag: 4, reload: 2.8, speed: 120, range: 80, spread: 0.003, pellets: 1, reserve: 12 },
  rocket: { name: 'Raketstyr', damage: 55, near: [[1, 55], [2, 35], [4, 15]], rate: 0.7, mag: 2, reload: 3, speed: 22, range: 45, spread: 0.01, pellets: 1, reserve: 6, blast: 4 },
});

// Hver bevægelse er god til noget og dårlig til noget andet.
export const MOVES = freeze({
  walker: { name: 'Går', speed: 6, side: 4, grip: 9, jump: 5.4 },
  wheels: { name: 'Hjul', speed: 8, side: 5, grip: 2.2, jump: 4.6 },
  hover: { name: 'Svæver', speed: 6, side: 5, grip: 2.6, jump: 0, float: 1.15 },
  hopper: { name: 'Hopper', speed: 5, side: 4, air: 8, grip: 8, jump: 7.4 },
  spider: { name: 'Kravler', speed: 5, side: 5, grip: 12, jump: 5 },
});

// En bot har 10 point at købe evner for. Ingen evne giver mere skade eller mere end 100 HP.
// Ingen evne må gøre en bot usynlig eller uovervindelig, og ingen evne må blokere skade.
// Ingen evne må ændre på en anden bot, gå gennem en væg eller føre ud af buret.
export const ABILITIES = freeze({
  smoke: { name: 'Røg', spawns: true, cost: 2, cooldown: 15, time: 6, r: 5, text: 'Røgsky på 5 meter, som ingen kan se igennem. Højst 4 meter fra dig' },
  magnet: { name: 'Magnet', cost: 2, cooldown: 10, r: 12, text: 'Trækker ting på jorden hen til dig fra 12 meter' },
  dash: { name: 'Spurt', cost: 3, cooldown: 6, time: 0.25, speed: 30, text: 'Skyder dig 7 meter frem' },
  radar: { name: 'Radar', cost: 3, cooldown: 12, r: 60, text: 'Viser alle bots inden for 60 meter i et øjeblik' },
  decoy: { name: 'Dobbeltgænger', spawns: true, cost: 3, cooldown: 14, time: 5, text: 'En falsk udgave af dig, som andre bots tror på. Starter hos dig' },
  repair: { name: 'Reparation', cost: 4, cooldown: 20, time: 3, heal: 10, text: 'Giver 10 HP i sekundet i 3 sekunder, mens du står stille' },
  blink: { name: 'Teleport', cost: 5, cooldown: 12, r: 9, text: 'Flytter dig op til 9 meter, men aldrig gennem en væg' },
});

// Stormen: hvor længe den venter, hvor længe den lukker, hvor mange meter der er ud til kanten bagefter, og hvor ondt den gør i sekundet.
export const ZONE = freeze([
  { wait: 24, close: 20, size: 25, damage: 1 },
  { wait: 18, close: 16, size: 15, damage: 2 },
  { wait: 14, close: 14, size: 8, damage: 4 },
  { wait: 10, close: 12, size: 3, damage: 8 },
  { wait: 8, close: 10, size: 0, damage: 14 },
]);

export const LOOT = freeze({ smg: 5, shotgun: 5, rifle: 4, sniper: 2, rocket: 2, medkit: 7, ammo: 6 });

// Hvad en bot må bruge af computeren. Går den over, mister den sin tur.
export const LIMITS = freeze({ code: 64 * 1024, memory: 16 << 20, stack: 256 << 10, think: 20, start: 200, thinkMs: 25, startMs: 150, parts: 80, logs: 12 });
