/** Sample data the fixtures share. Seeded, so every run and every cycle renders the same page. */

const FIRST = ['Mira', 'Tomas', 'Lena', 'Arjun', 'Sofia', 'Kenji', 'Amara', 'Lukas', 'Ines', 'Omar', 'Freya', 'Mateo'];
const LAST = ['Okafor', 'Lindqvist', 'Brandt', 'Mehta', 'Rossi', 'Tanaka', 'Diallo', 'Novak', 'Costa', 'Haddad'];
const ROLES = ['Admin', 'Editor', 'Viewer', 'Billing', 'Support'];
const TEAMS = ['Platform', 'Growth', 'Design', 'Data', 'Sales', 'Finance'];

/** A row of a people table. */
export interface BenchPerson {
  readonly id: number;
  readonly name: string;
  readonly email: string;
  readonly role: string;
  readonly team: string;
  readonly seats: number;
}

/** A deterministic generator over [0, 1). */
export function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

export function people(count: number): BenchPerson[] {
  const random = seeded(7);
  return Array.from({ length: count }, (_, index) => {
    const first = FIRST[index % FIRST.length];
    const last = LAST[Math.floor(index / FIRST.length) % LAST.length];
    return {
      id: index + 1,
      name: `${first} ${last}`,
      email: `${first}.${last}${index}@acme.dev`.toLowerCase(),
      role: ROLES[Math.floor(random() * ROLES.length)],
      team: TEAMS[Math.floor(random() * TEAMS.length)],
      seats: 1 + Math.floor(random() * 40),
    };
  });
}

/** `count` numbers wandering around `base`, for a chart series. */
export function series(count: number, seed: number, base = 100): number[] {
  const random = seeded(seed);
  let value = base;
  return Array.from({ length: count }, () => {
    value = Math.max(1, value + (random() - 0.5) * base * 0.2);
    return Math.round(value * 10) / 10;
  });
}

/** `count` labelled options, for a select or a list. */
export function options(count: number): { readonly value: number; readonly label: string }[] {
  return people(count).map(person => ({ value: person.id, label: `${person.name} (${person.team})` }));
}
