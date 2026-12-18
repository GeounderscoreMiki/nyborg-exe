export const PUZZLES = [
  {
    title: "OPGAVE 01 — CORRUPTED FILE",
    description: "En beskadiget systemlog indeholder en skjult adgangskode.",
    hints: [
      "Ikke alt i systemloggen er, som det burde være.",
      "Læg mærke til bogstavernes skrivemåde.",
      "Læs de seks store bogstaver oppefra og ned."
    ]
  },
  {
    title: "OPGAVE 02 — SILENT TRANSMISSION",
    description: "Syv grupper af punkter er opsnappet. Afkod transmissionen.",
    hints: [
      "Nogle mennesker læser med fingerspidserne.",
      "Hver gruppe består af seks mulige punkter og repræsenterer ét bogstav.",
      "Brug Braille-alfabetet. Kun de lysende grønne punkter tæller. Læs fra venstre mod højre."
    ]
  },
  {
    title: "OPGAVE 03 — NETWORK BREACH",
    description: "Navigér fra START til CORE med præcis 30 energienheder.",
    hints: [
      "Den billigste forbindelse er ikke nødvendigvis en del af den billigste samlede rute.",
      "Regn baglæns fra CORE. Notér den laveste samlede energipris fra hver server til CORE.",
      "Fem forkerte forbindelser er markeret med røde, stiplede linjer."
    ]
  },
  {
    title: "OPGAVE 04 — SECURITY OVERRIDE",
    description: "Deaktivér alle 16 sammenkoblede sikkerhedsmoduler.",
    hints: [
      "Sikkerhedsmodulerne er forbundet. Ét tryk påvirker flere moduler.",
      "Et tryk ændrer feltet selv samt naboerne over, under, til højre og venstre. Ikke diagonalt.",
      "Arbejd systematisk oppefra og ned. For hvert grønt felt i en række trykker du på feltet direkte nedenunder. Hvis den nederste række ikke ender mørk, skal du ændre startkombinationen i øverste række og gentage metoden."
    ]
  },
  {
    title: "OPGAVE 05 — MASTER OVERRIDE",
    description: "Genskab den sekscifrede systemadgangskode.",
    hints: [
      "Koden består af seks forskellige cifre mellem 0 og 9.",
      "Grøn betyder korrekt ciffer på korrekt plads. Gul betyder korrekt ciffer på forkert plads. Markeringerne afslører ikke, hvilke cifre de tilhører.",
      "Systemet har genskabt en del af adgangskoden."
    ]
  }
];

export const CORRUPTED_LOG = `[001] boot sequence initialized
[002] databAse integrity: 98%
[003] enCryption key mismatch
[004] connection established
[005] checksum: 7f9d002e
[006] paCket buffer restored
[007] authentication pending
[008] nEtwork latency: 42ms
[009] syStem integrity: 71%
[010] error code: 0x000004
[011] procesS status: halted
[012] awaiting authentication`;

// Dot order is 1, 2, 3, 4, 5, 6. The display places 1/4, 2/5, and 3/6.
export const BRAILLE_TRANSMISSION = [
  [1, 4, 5], [1, 5], [1, 4], [1, 2, 3, 5],
  [1, 3, 4, 5, 6], [1, 2, 3, 4], [2, 3, 4, 5]
];
