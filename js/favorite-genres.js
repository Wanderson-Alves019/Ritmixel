// Fonte única dos gêneros musicais favoritos: o <select> do perfil, a
// validação do cliente (js/firebase.js) e as regras do Firestore usam
// exatamente esta lista. Os valores antigos foram mantidos como estavam
// para perfis já salvos não quebrarem.
export const FAVORITE_GENRE_GROUPS = [
  {
    label: 'Brasil',
    genres: [
      'MPB', 'Samba', 'Pagode', 'Bossa nova', 'Sertanejo',
      'Sertanejo universitário', 'Forró', 'Piseiro', 'Arrocha', 'Axé',
      'Brega', 'Funk',
    ],
  },
  {
    label: 'Pop e urbano',
    genres: [
      'Pop', 'Rap e hip-hop', 'Trap', 'Phonk', 'Soul e R&B', 'Reggaeton',
      'Música latina', 'K-pop', 'Afrobeat',
    ],
  },
  {
    label: 'Rock e alternativo',
    genres: [
      'Rock', 'Rock alternativo', 'Indie', 'Metal', 'Punk', 'Emo', 'Folk',
      'Country',
    ],
  },
  {
    label: 'Eletrônica e dança',
    genres: ['Eletrônica', 'Dance', 'House', 'Techno', 'Lo-fi'],
  },
  {
    label: 'Clássicos e outros',
    genres: [
      'Jazz', 'Blues', 'Reggae', 'Clássica', 'Gospel', 'Trilhas sonoras',
      'Infantil', 'Outro',
    ],
  },
];

export const FAVORITE_GENRES = [
  '',
  ...FAVORITE_GENRE_GROUPS.flatMap((group) => group.genres),
];

const FAVORITE_GENRE_SET = new Set(FAVORITE_GENRES);

export function isFavoriteGenre(value) {
  return typeof value === 'string' && FAVORITE_GENRE_SET.has(value);
}

// O botão "Salvar preferência" só habilita quando há mudança de verdade:
// perfil carregado, nada salvando e valor selecionado diferente do salvo.
export function canSaveFavoriteGenre(selectedGenre, savedGenre, { profileLoaded = false, isSaving = false } = {}) {
  if (!profileLoaded || isSaving) return false;
  return (selectedGenre || '') !== (savedGenre || '');
}
