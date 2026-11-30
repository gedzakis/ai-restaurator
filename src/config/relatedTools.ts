import type { RelatedTool } from '../types/restoration';

/**
 * Konfiguracija povezanih alata i igara za sekciju "Isprobaj i druge alate".
 * Lako zamenite nazive, opise i URL adrese vašim stvarnim linkovima.
 */
export const RELATED_TOOLS: RelatedTool[] = [
  {
    id: 'tool-1',
    name: 'Uklanjač pozadine',
    category: 'Foto alat',
    description: 'Automatsko izdvajanje objekata i portreta na providnu ili jednobojnu pozadinu.',
    url: '#alat-pozadina',
  },
  {
    id: 'tool-2',
    name: 'Kompresor slika',
    category: 'Optimizacija',
    description: 'Brzo smanjenje veličine JPG, PNG i WEBP fajlova bez primetnog gubitka kvaliteta.',
    url: '#alat-kompresor',
  },
  {
    id: 'tool-3',
    name: 'Foto Slagalica',
    category: 'Mini igra',
    description: 'Kratka dnevna igra slaganja i pogađanja detalja sa istorijskih fotografija.',
    url: '#igra-slagalica',
  },
];
