export type FixtureSegment = {
  id: string;
  title: string;
  summary: string;
  messages: { role: 'user' | 'assistant'; text: string }[];
};

export type FixtureQuery = {
  text: string;
  previous?: { role: 'user' | 'assistant'; text: string }[];
  expect: string[];
};

export const SEGMENTS: FixtureSegment[] = [
  {
    id: 'coffee',
    title: 'Ordering coffee at the bar',
    summary:
      'The learner practised ordering at an Italian bar. They wrote "Vorrei un cappuccino" correctly but said "un cornetti"; the tutor corrected it to "un cornetto" and explained that cappuccino is a morning drink.',
    messages: [
      { role: 'user', text: 'Vorrei un cappuccino e un cornetti, per favore.' },
      {
        role: 'assistant',
        text: 'Quasi perfetto! Si dice "un cornetto" (singolare). In Italia il cappuccino si beve di solito la mattina.',
      },
      { role: 'user', text: 'Quanto costa un caffè al banco?' },
      {
        role: 'assistant',
        text: 'Al banco un espresso costa circa 1,20 euro; al tavolo spesso costa di più.',
      },
    ],
  },
  {
    id: 'passato',
    title: 'Passato prossimo with essere and avere',
    summary:
      'The tutor explained when the passato prossimo uses essere (movement, change of state, reflexive verbs) versus avere. The learner wrote "ho andato" and was corrected to "sono andato/a".',
    messages: [
      { role: 'user', text: 'Ieri ho andato al cinema con mia sorella.' },
      {
        role: 'assistant',
        text: 'Con i verbi di movimento come "andare" si usa essere: "sono andato" (o "sono andata").',
      },
      {
        role: 'user',
        text: 'So which verbs take essere in the passato prossimo? Is there a rule?',
      },
      {
        role: 'assistant',
        text: 'Most verbs of movement, change of state and all reflexive verbs take essere; transitive verbs take avere.',
      },
    ],
  },
  {
    id: 'train',
    title: 'Buying a train ticket',
    summary:
      'Roleplay at Roma Termini: the learner asked for a return ticket to Firenze, learned "andata e ritorno" and "binario", and the tutor reminded them to validate regional tickets.',
    messages: [
      {
        role: 'user',
        text: 'Un biglietto per Firenze, andata e ritorno, per favore.',
      },
      {
        role: 'assistant',
        text: 'Ecco a lei. Il treno parte dal binario 9 alle 10:15. Ricordi di convalidare il biglietto regionale!',
      },
    ],
  },
  {
    id: 'numbers',
    title: 'Numbers and prices',
    summary:
      'The learner practised numbers from 20 to 100 and saying prices in euros; confusion between "sessanta" and "settanta" was corrected.',
    messages: [
      { role: 'user', text: 'Quanto fa sessanta più dieci? Settanta?' },
      {
        role: 'assistant',
        text: 'Esatto: sessanta più dieci fa settanta. Attenzione: 60 = sessanta, 70 = settanta.',
      },
    ],
  },
];

export const QUERIES: FixtureQuery[] = [
  {
    text: 'Remind me, was it "sono andato" or "ho andato"?',
    expect: ['passato'],
  },
  {
    text: 'What did you tell me about drinking cappuccino in the afternoon?',
    expect: ['coffee'],
  },
  {
    text: 'Come si dice "return ticket" in italiano? Me lo hai già spiegato.',
    expect: ['train'],
  },
  {
    text: 'And the other one?',
    previous: [
      { role: 'user', text: 'Which verbs use essere in the past?' },
      {
        role: 'assistant',
        text: 'Movement and change-of-state verbs, like andare and diventare.',
      },
    ],
    expect: ['passato'],
  },
  {
    text: 'Let us talk about my favourite football team today.',
    expect: [],
  },
  {
    text: 'Can you teach me the days of the week?',
    expect: [],
  },
];
