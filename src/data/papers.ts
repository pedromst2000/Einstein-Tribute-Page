/**
 * Six of Einstein's theories, shown as museum exhibits. Texts live in the i18n files
 * (papers.items.<key>): the theory's name, its idea in a few words (tagline) and in one
 * sentence, the meaning of each symbol (in the same order as `symbols` here), a short note
 * on where the equation applies and who confirmed it; its two sources live here.
 * Equations use a tiny markup: `_{…}` subscript, `^{…}` superscript; h̄ is written with a real
 * combining macron, so the bar survives copy and paste.
 *
 * Years are kept apart, as a physicist would: `published` is when Einstein's paper
 * appeared, `confirmed` when an experiment or observation first proved it right
 * (verified against the papers and the sources below).
 */
export type PaperAccent = "violet" | "blue" | "amber";

export type PaperSource = {
  url: string;
  /** Title of the source, as published (in English) */
  label: string;
  /** Publisher or website */
  site: string;
};

export type Paper = {
  key: string;
  /** Year Einstein's paper was published */
  published: number;
  /** Year of the first experimental confirmation (label: papers.items.<key>.confirmedBy) */
  confirmed: number;
  equation: string;
  symbols: string[];
  accent: PaperAccent;
  /**
   * Two English sources: the theory (Einstein's paper in translation, or a text stating his
   * result) and its first confirmation (the original paper of the experiment)
   */
  sources: Record<"theory" | "confirmation", PaperSource>;
};

export const PAPERS: Paper[] = [
  {
    // "On a Heuristic Point of View Concerning the Production and Transformation of
    // Light", Annalen der Physik, published 9 June 1905. Millikan's precision tests
    // (1914-1916): Physical Review 7, 355 (1916)
    key: "photoelectric",
    published: 1905,
    confirmed: 1916,
    equation: "E_{k,max} = hf − φ",
    symbols: ["E_{k,max}", "h", "f", "φ"],
    accent: "amber",
    sources: {
      theory: {
        url: "https://en.wikisource.org/wiki/Translation:On_a_Heuristic_Point_of_View_about_the_Creation_and_Conversion_of_Light",
        label: "Einstein (1905), the light-quantum paper",
        site: "Wikisource",
      },
      confirmation: {
        url: "https://www.nobelprize.org/prizes/physics/1923/millikan/lecture/",
        label:
          "Millikan, Nobel Lecture (1924): The Electron and the Light-Quant",
        site: "NobelPrize.org",
      },
    },
  },
  {
    // Annalen der Physik, published 18 July 1905; Jean Perrin's measurements (1908-1909)
    key: "brownian",
    published: 1905,
    confirmed: 1908,
    equation: "⟨x^{2}⟩ = 2Dt",
    symbols: ["⟨x^{2}⟩", "D", "t"],
    accent: "violet",
    sources: {
      theory: {
        url: "https://www.aps.org/apsnews/2005/02/this-month-in-physics-history",
        label: "Einstein and Brownian Motion, APS News",
        site: "APS News",
      },
      confirmation: {
        url: "https://www.nobelprize.org/prizes/physics/1926/perrin/lecture/",
        label:
          "Perrin, Nobel Lecture (1926): Discontinuous Structure of Matter",
        site: "NobelPrize.org",
      },
    },
  },
  {
    // "On the Electrodynamics of Moving Bodies", published 26 September 1905;
    // time dilation first measured by Ives and Stilwell (1938)
    key: "special",
    published: 1905,
    confirmed: 1938,
    equation: "Δt = γ Δτ",
    symbols: ["Δt", "γ", "Δτ"],
    accent: "blue",
    sources: {
      theory: {
        url: "https://www.fourmilab.ch/etexts/einstein/specrel/www/",
        label: "Einstein (1905), On the Electrodynamics of Moving Bodies",
        site: "Fourmilab",
      },
      confirmation: {
        url: "https://opg.optica.org/josa/abstract.cfm?uri=josa-28-7-215",
        label: "Ives & Stilwell (1938), J. Opt. Soc. Am. 28, 215",
        site: "Optica",
      },
    },
  },
  {
    // "Does the Inertia of a Body Depend Upon Its Energy Content?", published 21 November
    // 1905; first checked by Cockcroft and Walton splitting lithium (1932)
    key: "massEnergy",
    published: 1905,
    confirmed: 1932,
    equation: "E = mc^{2}",
    symbols: ["E", "m", "c"],
    accent: "violet",
    sources: {
      theory: {
        url: "https://www.fourmilab.ch/etexts/einstein/E_mc2/www/",
        label:
          "Einstein (1905), Does the Inertia of a Body Depend Upon Its Energy Content?",
        site: "Fourmilab",
      },
      confirmation: {
        url: "https://www.aps.org/apsnews/2005/04/september-1905-energy-mass-equivalent",
        label:
          "September 1905: Energy and Mass are Equivalent (Cockcroft & Walton, 1932)",
        site: "APS News",
      },
    },
  },
  {
    // "The Field Equations of Gravitation", Prussian Academy, 25 November 1915;
    // light bending measured at the eclipse of 29 May 1919
    key: "general",
    published: 1915,
    confirmed: 1919,
    equation: "G_{μν} = (8πG / c^{4}) T_{μν}",
    symbols: ["G_{μν}", "G", "c", "T_{μν}"],
    accent: "blue",
    sources: {
      theory: {
        url: "https://en.wikisource.org/wiki/Translation:The_Field_Equations_of_Gravitation",
        label: "Einstein (1915), The Field Equations of Gravitation",
        site: "Wikisource",
      },
      confirmation: {
        url: "https://royalsociety.org/blog/2024/08/observing-relativity/",
        label: "Observing general relativity: the 1919 eclipse",
        site: "Royal Society",
      },
    },
  },
  {
    // "Approximative Integration of the Field Equations of Gravitation", Prussian
    // Academy, 22 June 1916 (linearised, empty space); GW150914, 14 September 2015
    key: "waves",
    published: 1916,
    confirmed: 2015,
    equation: "□ h̄_{μν} = 0",
    symbols: ["□", "h̄_{μν}"],
    accent: "amber",
    sources: {
      theory: {
        url: "https://www.ligo.caltech.edu/page/what-are-gw",
        label: "LIGO Caltech: What are gravitational waves?",
        site: "LIGO Caltech",
      },
      confirmation: {
        url: "https://www.ligo.org/detections/gw150914/",
        label: "GW150914: the first direct detection of gravitational waves",
        site: "LIGO",
      },
    },
  },
];

export const NOBEL_URL =
  "https://www.nobelprize.org/prizes/physics/1921/einstein/facts/";
