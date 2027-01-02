// Interface dos quatro recursos sociais: cápsula do tempo, passaporte
// musical, fita colaborativa do ano e prateleira de vinis. O app.js entra
// com o contexto (perfil, amigos, faixa atual, fila); dados e regras
// moram em js/firebase.js e js/social-features-policy.js.

import {
  addCollabEntry,
  closeCollabTape,
  createCollabTape,
  createTimeCapsule,
  deleteCollabTape,
  deleteTimeCapsule,
  inviteToCollabTape,
  loadCollabEntries,
  loadCollabTapes,
  loadListeningCatalogInputs,
  loadTimeCapsules,
  openTimeCapsule,
  removeCollabEntry,
  removeFromCollabTape,
  saveProfileShowcase,
  subscribeCollabTape,
  voteCollabEntry,
} from './firebase.js?v=20270102-1';
import {
  CAPSULE_PENDING_LIMIT_PER_PAIR,
  canDeleteCollabTape,
  canVoteCollabEntry,
  capsuleOpensAt,
  capsuleState,
  derivePassport,
  deriveVinylShelf,
  rankCollabEntries,
  sanitizePassportSummary,
  sanitizeVinylShelf,
} from './social-features-policy.js?v=20270102-1';
import { parseYouTubeLink } from './youtube-player.js?v=20270102-1';
import { fetchYouTubeMetadata } from './youtube-metadata.js?v=20270102-1';

const $ = (selector) => document.querySelector(selector);

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}

function formatDate(value) {
  const date = value?.toDate ? value.toDate() : value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return 'data a definir';
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(date);
}

const ICONS = {
  capsule: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3v3M12 18v3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M3 12h3M18 12h3"/><circle cx="12" cy="12" r="4.2"/><path d="M12 9.8V12l1.6 1.2"/></svg>',
  passport: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 3.5h12a1.5 1.5 0 0 1 1.5 1.5v15.5H7.5A1.5 1.5 0 0 1 6 19Z"/><circle cx="12.7" cy="10" r="3.2"/><path d="M9.5 10h6.4M12.7 6.8c1.7 2 1.7 4.4 0 6.4M12.7 6.8c-1.7 2-1.7 4.4 0 6.4M9.8 17.4h5.8"/></svg>',
  tape: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="6" width="18" height="12.5" rx="2.2"/><circle cx="8.4" cy="11.6" r="1.9"/><circle cx="15.6" cy="11.6" r="1.9"/><path d="M8.4 11.6h7.2M6.8 18.5l1.6-2.6h7.2l1.6 2.6"/></svg>',
  vinyl: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.6"/><path d="M12 3.5a8.5 8.5 0 0 1 6 2.5"/></svg>',
};

let context = null;
let capsules = { received: [], sent: [] };
let capsuleContents = new Map();
let capsulesLoadedFor = '';
let tapes = [];
let selectedTapeId = '';
let tapeEntries = [];
let tapesLoadedFor = '';
let tapeWatcherStop = null;
let watchedTapeId = '';
let pendingDeleteTapeId = '';
let deletingTapeId = '';
let passportData = null;
let shelfData = [];
let showcaseLoadedFor = '';
let showcaseSavedKey = '';

function profile() { return context?.getProfile?.() || null; }
function friends() { return context?.getFriends?.() || []; }
function nameFor(id) {
  if (!id) return 'Alguém';
  if (profile()?.ritmixelId === id) return profile().displayName || 'Você';
  return friends().find((friend) => friend.ritmixelId === id)?.displayName || id;
}
function avatarFor(id) {
  if (profile()?.ritmixelId === id) return profile().photoURL || '';
  return friends().find((friend) => friend.ritmixelId === id)?.photoURL || '';
}

function loginNoticeHtml(feature) {
  return `<div class="four-login-notice"><p>Entre com Google para usar ${escapeHtml(feature)}. Visitante continua ouvindo e montando a fila normalmente.</p><button type="button" class="four-primary" data-four-login>Entrar com Google</button></div>`;
}

async function trackFromInput(linkValue, useCurrent) {
  if (useCurrent) {
    const current = context?.getCurrentTrack?.();
    if (!current?.videoId) throw new Error('Nenhuma música tocando agora. Cole um link ou dê play primeiro.');
    return {
      videoId: current.videoId,
      title: current.title || 'Faixa do YouTube',
      artist: current.artist || '',
    };
  }
  const parsed = parseYouTubeLink(String(linkValue || '').trim());
  if (!parsed || parsed.kind !== 'video') throw new Error('Cole um link válido de vídeo do YouTube.');
  let title = 'Faixa do YouTube';
  let artist = '';
  try {
    const metadata = await fetchYouTubeMetadata(parsed.videoId);
    title = metadata?.title || title;
    artist = metadata?.artist || metadata?.channel || '';
  } catch { /* título genérico; o link continua válido */ }
  return { videoId: parsed.videoId, title, artist };
}

// --- Cápsula do tempo -----------------------------------------------------

function capsuleCardHtml(capsule, direction) {
  const state = capsuleState(capsule);
  const otherId = direction === 'received' ? capsule.senderId : capsule.recipientId;
  const otherName = capsule.senderId === capsule.recipientId ? 'Você' : nameFor(otherId);
  const content = capsuleContents.get(capsule.id);
  const testTag = capsule.test ? '<span class="four-tag">teste</span>' : '';
  let body = '';
  if (state === 'sealed') {
    body = `<p class="four-muted">Lacrada. Abre em <strong>${escapeHtml(formatDate(capsule.opensAt))}</strong>. Nem você nem quem recebe vê a música e o recado antes disso${direction === 'sent' ? ' — só quem mandou guarda a lembrança' : ''}.</p>`;
  } else if (!content) {
    body = `<p class="four-muted">${state === 'ready' ? 'Chegou o dia. A cápsula está pronta para abrir.' : 'Cápsula aberta.'}</p>
      <button type="button" class="four-primary" data-capsule-open="${escapeHtml(capsule.id)}">${state === 'ready' ? 'Abrir cápsula' : 'Ver cápsula'}</button>`;
  } else {
    body = `<div class="four-capsule-opened">
      ${content.track ? `<div class="four-track"><img src="${escapeHtml(content.track.thumbnail)}" alt="" loading="lazy" /><div><strong>${escapeHtml(content.track.title)}</strong><small>${escapeHtml(content.track.artist || 'YouTube')}</small></div>
      <button type="button" class="four-chip-button" data-four-add-track="${escapeHtml(content.track.videoId)}" data-four-add-title="${escapeHtml(content.track.title)}" data-four-add-artist="${escapeHtml(content.track.artist || '')}">＋ Fila</button></div>` : ''}
      ${content.message ? `<blockquote class="four-capsule-message">${escapeHtml(content.message)}</blockquote>` : ''}
    </div>`;
  }
  const canDelete = (direction === 'received' && capsule.senderId === capsule.recipientId && state !== 'opened')
    || (direction === 'received' && state === 'opened');
  return `<article class="four-card capsule-card is-${state}">
    <div class="four-card-head"><span class="four-icon">${ICONS.capsule}</span>
      <div><strong>${direction === 'received' ? `De ${escapeHtml(otherName)}` : `Para ${escapeHtml(otherName)}`}</strong>
      <small>${state === 'sealed' ? `Abre em ${escapeHtml(formatDate(capsule.opensAt))}` : state === 'ready' ? 'Pronta para abrir' : `Aberta · era para ${escapeHtml(formatDate(capsule.opensAt))}`}</small></div>
      ${testTag}
      ${canDelete ? `<button type="button" class="four-ghost" data-capsule-delete="${escapeHtml(capsule.id)}">Apagar</button>` : ''}
    </div>${body}</article>`;
}

function renderCapsules() {
  const root = $('#capsule-content');
  if (!root) return;
  if (!profile()) { root.innerHTML = loginNoticeHtml('a cápsula do tempo'); return; }
  const recipientOptions = [
    `<option value="${escapeHtml(profile().ritmixelId)}">Para mim, no futuro</option>`,
    ...friends().map((friend) => `<option value="${escapeHtml(friend.ritmixelId)}">${escapeHtml(friend.displayName || friend.ritmixelId)}</option>`),
  ].join('');
  const opensLabel = formatDate(capsuleOpensAt(new Date()));
  root.innerHTML = `
    <form class="four-form" id="capsule-form">
      <label>Para quem
        <select id="capsule-recipient">${recipientOptions}</select>
      </label>
      <label>Link da música
        <input id="capsule-link" type="url" inputmode="url" autocomplete="off" placeholder="Cole o link do YouTube" />
      </label>
      <label class="four-check"><input id="capsule-current" type="checkbox" /> Usar a música que está tocando agora</label>
      <label>Recado para o futuro
        <textarea id="capsule-message" maxlength="280" rows="3" placeholder="O que você quer lembrar daqui a um ano?"></textarea>
      </label>
      <label class="four-check four-check-test"><input id="capsule-test" type="checkbox" /> Cápsula de teste: abre em 1 minuto, só para conferir o fluxo</label>
      <p class="four-muted" id="capsule-date-note">Sem o teste, ela abre em <strong>${escapeHtml(opensLabel)}</strong>, daqui a um ano. Quem recebe vê que a cápsula existe, mas não vê música nem recado antes da data.</p>
      <p class="four-muted">Limite de ${CAPSULE_PENDING_LIMIT_PER_PAIR} cápsulas pendentes para a mesma pessoa, inclusive para você mesmo.</p>
      <button type="submit" class="four-primary" id="capsule-submit">Lacrar cápsula</button>
      <p class="tool-status" id="capsule-status" role="status" aria-live="polite"></p>
    </form>
    <h3 class="four-subtitle">Suas cápsulas</h3>
    <div class="four-list">${capsules.received.length
      ? capsules.received.map((capsule) => capsuleCardHtml(capsule, 'received')).join('')
      : '<p class="four-empty">Nenhuma cápsula esperando por você ainda. Lacre a primeira para o seu eu do futuro.</p>'}</div>
    ${capsules.sent.length ? `<h3 class="four-subtitle">Enviadas para amigos</h3><div class="four-list">${capsules.sent.map((capsule) => capsuleCardHtml(capsule, 'sent')).join('')}</div>` : ''}`;
}

async function refreshCapsules(force = false) {
  if (!profile()) { renderCapsules(); return; }
  if (!force && capsulesLoadedFor === profile().ritmixelId) { renderCapsules(); return; }
  try {
    capsules = await loadTimeCapsules();
    capsulesLoadedFor = profile().ritmixelId;
  } catch (error) {
    console.warn('Não foi possível carregar as cápsulas.', error);
    context?.showToast?.('Não foi possível carregar as cápsulas agora. As regras do Firebase podem ainda não estar publicadas.', true);
  }
  renderCapsules();
}

// --- Fita colaborativa ------------------------------------------------------

function tapeCardHtml(tape) {
  const selected = tape.id === selectedTapeId;
  return `<button type="button" class="four-tape-tab${selected ? ' is-selected' : ''}" data-tape-select="${escapeHtml(tape.id)}" aria-pressed="${selected}">
    <img src="./assets/cassettes/${tape.year}.png" alt="" loading="lazy" onerror="this.src='./assets/cassettes/2030.png'" />
    <span><strong>${escapeHtml(tape.title)}</strong><small>${tape.participantIds.length} ${tape.participantIds.length === 1 ? 'pessoa' : 'pessoas'} · ${tape.status === 'closed' ? 'encerrada' : 'aberta para indicações'}</small></span>
  </button>`;
}

function renderCollab() {
  const root = $('#collab-content');
  if (!root) return;
  if (!profile()) { root.innerHTML = loginNoticeHtml('a fita da turma'); return; }
  const tape = tapes.find((item) => item.id === selectedTapeId) || tapes[0] || null;
  if (tape) selectedTapeId = tape.id;
  const ranked = tape ? rankCollabEntries(tapeEntries, tape.participantIds) : [];
  const isOwner = tape && tape.ownerId === profile().ritmixelId;
  const myEntries = ranked.filter((entry) => entry.suggesterId === profile().ritmixelId);
  const inviteOptions = friends()
    .filter((friend) => tape && !tape.participantIds.includes(friend.ritmixelId))
    .map((friend) => `<option value="${escapeHtml(friend.ritmixelId)}">${escapeHtml(friend.displayName || friend.ritmixelId)}</option>`)
    .join('');
  const entriesHtml = ranked.length ? ranked.map((entry, index) => {
    const voted = entry.votes.includes(profile().ritmixelId);
    const canVote = tape.status === 'open' && canVoteCollabEntry(entry, profile().ritmixelId, tape.participantIds);
    return `<article class="four-card collab-entry">
      <span class="collab-position">${String(index + 1).padStart(2, '0')}</span>
      <img src="${escapeHtml(entry.track.thumbnail)}" alt="" loading="lazy" />
      <div class="collab-entry-copy"><strong>${escapeHtml(entry.track.title)}</strong>
      <small>${escapeHtml(entry.track.artist || 'YouTube')} · indicada por ${escapeHtml(nameFor(entry.suggesterId))}</small>
      <small class="collab-votes">${entry.voteCount} ${entry.voteCount === 1 ? 'voto' : 'votos'}${entry.votes.length ? ` · ${escapeHtml(entry.votes.map(nameFor).join(', '))}` : ''}</small></div>
      ${canVote ? `<button type="button" class="four-chip-button${voted ? ' is-voted' : ''}" data-tape-vote="${escapeHtml(entry.id)}" data-tape-voted="${voted}" aria-pressed="${voted}">${voted ? 'Votado' : 'Votar'}</button>` : ''}
      ${tape.status === 'open' && entry.suggesterId === profile().ritmixelId ? `<button type="button" class="four-ghost" data-tape-remove-entry="${escapeHtml(entry.id)}">Retirar</button>` : ''}
    </article>`;
  }).join('') : '<p class="four-empty">Nenhuma indicação ainda. Cada pessoa indica até 3 músicas e vota nas dos outros.</p>';

  root.innerHTML = `
    <form class="four-form four-form-inline" id="collab-create-form">
      <label>Nome da fita
        <input id="collab-title" type="text" maxlength="60" placeholder="Fita da turma ${new Date().getFullYear()}" />
      </label>
      <button type="submit" class="four-primary">Criar fita de ${new Date().getFullYear()}</button>
    </form>
    ${tapes.length ? `<div class="four-tape-tabs">${tapes.map(tapeCardHtml).join('')}</div>` : '<p class="four-empty">Você ainda não participa de nenhuma fita da turma. Crie uma e convide os amigos.</p>'}
    ${tape ? `
    <section class="collab-detail" aria-label="${escapeHtml(tape.title)}">
      <div class="collab-cover"><img src="./assets/cassettes/${tape.year}.png" alt="Capa das fitas de ${tape.year}" loading="lazy" onerror="this.src='./assets/cassettes/2030.png'" />
        <div><strong>${escapeHtml(tape.title)}</strong>
        <small>${tape.status === 'closed' ? 'Fita encerrada, na ordem dos votos' : 'Ranking ao vivo pelos votos da turma'} · criada por ${escapeHtml(nameFor(tape.ownerId))}</small></div>
      </div>
      <div class="collab-participants">${tape.participantIds.map((id) => `<span class="collab-participant">${avatarFor(id) ? `<img src="${escapeHtml(avatarFor(id))}" alt="" loading="lazy" />` : ''}${escapeHtml(nameFor(id))}${id === tape.ownerId ? ' · dono' : ''}${isOwner && id !== tape.ownerId && tape.status === 'open' ? `<button type="button" class="four-ghost" data-tape-remove-participant="${escapeHtml(id)}" aria-label="Remover ${escapeHtml(nameFor(id))} da fita">×</button>` : ''}</span>`).join('')}</div>
      ${isOwner && tape.status === 'open' && inviteOptions ? `<form class="four-form four-form-inline" id="collab-invite-form">
        <label>Convidar amigo <select id="collab-invite-select">${inviteOptions}</select></label>
        <button type="submit" class="four-chip-button">Convidar</button>
      </form>` : ''}
      ${tape.status === 'open' ? `<form class="four-form" id="collab-entry-form">
        <label>Sua indicação (${myEntries.length}/3)
          <input id="collab-entry-link" type="url" inputmode="url" autocomplete="off" placeholder="Cole o link do YouTube" ${myEntries.length >= 3 ? 'disabled' : ''} />
        </label>
        <label class="four-check"><input id="collab-entry-current" type="checkbox" ${myEntries.length >= 3 ? 'disabled' : ''} /> Indicar a música que está tocando agora</label>
        <button type="submit" class="four-primary" ${myEntries.length >= 3 ? 'disabled' : ''}>Indicar música</button>
      </form>` : ''}
      <div class="four-list">${entriesHtml}</div>
      <div class="four-actions">
        <button type="button" class="four-primary" data-tape-play ${ranked.length ? '' : 'disabled'}>${tape.status === 'closed' ? 'Tocar a fita da turma' : 'Tocar o ranking atual'}</button>
        ${isOwner && tape.status === 'open' ? '<button type="button" class="four-chip-button" data-tape-close>Encerrar e fechar a fita</button>' : ''}
        ${canDeleteCollabTape(tape, profile().ritmixelId) ? '<button type="button" class="four-danger-ghost" data-tape-delete>Excluir fita</button>' : ''}
        ${!isOwner ? '<button type="button" class="four-ghost" data-tape-leave>Sair da fita</button>' : ''}
      </div>
      ${pendingDeleteTapeId === tape.id ? `<section class="collab-delete-confirm" role="alertdialog" aria-labelledby="collab-delete-title" aria-describedby="collab-delete-text">
        <strong id="collab-delete-title">Excluir esta fita?</strong>
        <p id="collab-delete-text">Excluir “${escapeHtml(tape.title)}” apaga as indicações e os votos para todo mundo, sem volta. Quem estiver com a fita aberta vai ver o aviso e voltar para a lista.</p>
        <div class="remove-friend-actions">
          <button type="button" class="remove-friend-cancel" data-tape-delete-cancel ${deletingTapeId ? 'disabled' : ''}>Cancelar</button>
          <button type="button" class="remove-friend-confirm" data-tape-delete-confirm ${deletingTapeId ? 'disabled' : ''}>${deletingTapeId ? 'Excluindo…' : 'Excluir para todos'}</button>
        </div>
      </section>` : ''}
      <p class="tool-status" id="collab-status" role="status" aria-live="polite"></p>
    </section>` : ''}`;
}

function stopTapeWatcher() {
  if (tapeWatcherStop) { try { tapeWatcherStop(); } catch { /* ouvinte já parado */ } }
  tapeWatcherStop = null;
  watchedTapeId = '';
}

// Quem está com a fita aberta percebe se o dono excluir: aviso claro e
// volta para a lista, sem tela quebrada nem erro feio.
function watchSelectedTape() {
  const tapeId = selectedTapeId;
  if (!tapeId || !profile() || watchedTapeId === tapeId) return;
  stopTapeWatcher();
  watchedTapeId = tapeId;
  tapeWatcherStop = subscribeCollabTape(tapeId, () => {
    if (deletingTapeId === tapeId || selectedTapeId !== tapeId) return;
    const gone = tapes.find((tape) => tape.id === tapeId);
    stopTapeWatcher();
    tapes = tapes.filter((tape) => tape.id !== tapeId);
    tapeEntries = [];
    if (pendingDeleteTapeId === tapeId) pendingDeleteTapeId = '';
    selectedTapeId = tapes[0]?.id || '';
    context?.showToast?.(`A fita “${gone?.title || 'da turma'}” foi excluída pelo dono.`, true);
    void refreshTapes(true);
  });
}

async function refreshTapes(force = false) {
  if (!profile()) { renderCollab(); return; }
  try {
    if (force || tapesLoadedFor !== profile().ritmixelId) {
      tapes = await loadCollabTapes();
      tapesLoadedFor = profile().ritmixelId;
      if (!tapes.some((tape) => tape.id === selectedTapeId)) selectedTapeId = tapes[0]?.id || '';
    }
    tapeEntries = selectedTapeId ? await loadCollabEntries(selectedTapeId) : [];
  } catch (error) {
    console.warn('Não foi possível carregar as fitas da turma.', error);
    context?.showToast?.('Não foi possível carregar a fita da turma agora. As regras do Firebase podem ainda não estar publicadas.', true);
  }
  watchSelectedTape();
  renderCollab();
}

// --- Passaporte e prateleira ----------------------------------------------

function stampGroupHtml(title, stamps) {
  return `<div class="passport-group"><h4>${escapeHtml(title)}</h4><div class="passport-stamps">
    ${stamps.map((stamp) => `<span class="passport-stamp${stamp.earned ? ' is-earned' : ''}" title="${stamp.earned ? 'Carimbo conquistado' : 'Ainda falta'}">${escapeHtml(stamp.name)}</span>`).join('')}
  </div></div>`;
}

function renderPassport() {
  const root = $('#passport-body');
  if (!root) return;
  if (!profile()) { root.innerHTML = '<p class="four-empty">Entre com Google para ver seu passaporte musical.</p>'; return; }
  if (!passportData) { root.innerHTML = '<p class="four-empty">Carimbando seu passaporte…</p>'; return; }
  const { groups, earned, total, percent } = passportData;
  root.innerHTML = `
    <div class="passport-head"><span class="four-icon">${ICONS.passport}</span>
      <div><strong>${percent}% do passaporte</strong><small>${earned} de ${total} carimbos</small></div>
      <div class="passport-bar" role="img" aria-label="Passaporte ${percent}% completo"><i style="width:${percent}%"></i></div>
    </div>
    ${stampGroupHtml('Gêneros', groups.genres)}
    ${stampGroupHtml('Países', groups.countries)}
    ${stampGroupHtml('Décadas', groups.decades)}
    <p class="four-muted">Os carimbos vêm do que você já ouviu nas fitas cassetes (gênero, país e década cadastrados no catálogo), do seu gênero favorito e da rádio pública brasileira. Música sem metadado conhecido não gera carimbo inventado.</p>`;
}

export function vinylShelfHtml(shelf, ownerName = '', avatarUrl = '') {
  const clean = sanitizeVinylShelf(shelf);
  if (!clean) {
    return '<p class="four-empty">A prateleira ainda está vazia. Ouça algumas músicas e os artistas mais tocados viram vinis aqui.</p>';
  }
  return `<div class="vinyl-shelf">
    ${avatarUrl ? `<img class="vinyl-shelf-maguinho" src="${escapeHtml(avatarUrl)}" alt="Maguinho de ${escapeHtml(ownerName || 'quem ouve')} segurando o vinil favorito" loading="lazy" />` : ''}
    <div class="vinyl-shelf-discs">${clean.artists.map((artist, index) => `
      <button type="button" class="vinyl-disc${index === 0 ? ' is-favorite' : ''}" data-four-add-track="${escapeHtml(artist.videoId)}" data-four-add-title="${escapeHtml(artist.title)}" data-four-add-artist="${escapeHtml(artist.name)}"
        aria-label="Adicionar ${escapeHtml(artist.title)}, de ${escapeHtml(artist.name)}, na fila" title="${escapeHtml(artist.title)}">
        <span class="vinyl-disc-art"><img src="${escapeHtml(artist.thumbnail)}" alt="" loading="lazy" /><i aria-hidden="true"></i></span>
        <strong>${escapeHtml(artist.name)}</strong>
        <small>${artist.count} ${artist.count === 1 ? 'reprodução' : 'reproduções'}${index === 0 ? ' · favorito' : ''}</small>
      </button>`).join('')}
    </div>
  </div>`;
}

function renderShelf() {
  const root = $('#vinyl-shelf-body');
  if (!root) return;
  if (!profile()) { root.innerHTML = '<p class="four-empty">Entre com Google para montar sua prateleira de vinis.</p>'; return; }
  root.innerHTML = vinylShelfHtml({ artists: shelfData }, profile().displayName, profile().photoURL);
}

export function fourFeaturesPublicHtml(publicProfile) {
  const shelf = sanitizeVinylShelf(publicProfile?.vinylShelf);
  const passport = sanitizePassportSummary(publicProfile?.passportSummary);
  const shelfCard = shelf ? `<section class="modal-listening vinyl-shelf-public"><h3>Prateleira de vinis</h3>${vinylShelfHtml(shelf, publicProfile.displayName, publicProfile.photoURL)}</section>` : '';
  const passportCard = passport ? `<section class="modal-listening passport-public"><h3>Passaporte musical</h3>
    <p><strong>${passport.percent}% completo</strong> · ${passport.earned} de ${passport.total} carimbos · ${passport.genres} gêneros, ${passport.countries} países, ${passport.decades} décadas</p></section>` : '';
  return `${shelfCard}${passportCard}`;
}

async function refreshShowcase() {
  if (!profile()) { passportData = null; shelfData = []; renderPassport(); renderShelf(); return; }
  const ownerId = profile().ritmixelId;
  if (showcaseLoadedFor === ownerId && passportData) { renderPassport(); renderShelf(); return; }
  renderPassport();
  renderShelf();
  try {
    const [inputs, catalog] = await Promise.all([
      loadListeningCatalogInputs(),
      context?.getCassetteCatalog?.() || Promise.resolve({}),
    ]);
    if (profile()?.ritmixelId !== ownerId) return;
    passportData = derivePassport({
      catalog,
      listenedVideoIds: inputs.tracks.map((track) => track.videoId),
      favoriteGenre: profile().favoriteGenre || '',
      radioSeconds: inputs.radioSeconds,
    });
    shelfData = deriveVinylShelf(inputs.tracks);
    showcaseLoadedFor = ownerId;

    // Aviso de carimbo novo, sem gritar na primeira vez que abre.
    const stampKey = `ritmixel.passport.stamps.${ownerId}`;
    const earnedNames = Object.values(passportData.groups).flat()
      .filter((stamp) => stamp.earned).map((stamp) => stamp.name);
    try {
      const seen = JSON.parse(localStorage.getItem(stampKey) || 'null');
      if (Array.isArray(seen)) {
        const fresh = earnedNames.filter((name) => !seen.includes(name));
        if (fresh.length) context?.showToast?.(`Carimbo novo no passaporte: ${fresh.slice(0, 3).join(', ')}${fresh.length > 3 ? '…' : ''}`);
      }
      localStorage.setItem(stampKey, JSON.stringify(earnedNames));
    } catch { /* armazenamento indisponível não quebra o passaporte */ }

    const showcase = {
      vinylShelf: shelfData.length ? { artists: shelfData } : null,
      passportSummary: passportData.summary,
    };
    const key = JSON.stringify(showcase);
    if (key !== showcaseSavedKey) {
      showcaseSavedKey = key;
      saveProfileShowcase(showcase).catch((error) => {
        console.warn('Não foi possível publicar prateleira/passaporte no perfil.', error);
      });
    }
  } catch (error) {
    console.warn('Não foi possível montar passaporte e prateleira.', error);
  }
  renderPassport();
  renderShelf();
}

// --- Ligação com o app ------------------------------------------------------

function setStatus(selector, message, isError = false) {
  const element = $(selector);
  if (!element) return;
  element.textContent = message;
  element.classList.toggle('is-error', isError);
}

export function initFourFeatures(nextContext) {
  context = nextContext;

  document.addEventListener('click', async (event) => {
    const login = event.target.closest('[data-four-login]');
    if (login) { context?.requestLogin?.(); return; }

    const addTrack = event.target.closest('[data-four-add-track]');
    if (addTrack) {
      context?.addTracks?.([{
        videoId: addTrack.dataset.fourAddTrack,
        title: addTrack.dataset.fourAddTitle || '',
        artist: addTrack.dataset.fourAddArtist || '',
      }]);
      return;
    }

    const openButton = event.target.closest('[data-capsule-open]');
    if (openButton) {
      openButton.disabled = true;
      try {
        const content = await openTimeCapsule(openButton.dataset.capsuleOpen);
        capsuleContents.set(content.id, content);
        renderCapsules();
        context?.showToast?.('Cápsula aberta. Que lembrança boa.');
      } catch (error) {
        openButton.disabled = false;
        context?.showToast?.(error.message || 'Não foi possível abrir a cápsula.', true);
      }
      return;
    }

    const deleteButton = event.target.closest('[data-capsule-delete]');
    if (deleteButton) {
      deleteButton.disabled = true;
      try {
        await deleteTimeCapsule(deleteButton.dataset.capsuleDelete);
        capsuleContents.delete(deleteButton.dataset.capsuleDelete);
        await refreshCapsules(true);
        context?.showToast?.('Cápsula apagada.');
      } catch (error) {
        deleteButton.disabled = false;
        context?.showToast?.(error.message || 'Não foi possível apagar a cápsula.', true);
      }
      return;
    }

    const tapeSelect = event.target.closest('[data-tape-select]');
    if (tapeSelect) {
      selectedTapeId = tapeSelect.dataset.tapeSelect;
      pendingDeleteTapeId = '';
      tapeEntries = await loadCollabEntries(selectedTapeId).catch(() => []);
      watchSelectedTape();
      renderCollab();
      return;
    }

    const voteButton = event.target.closest('[data-tape-vote]');
    if (voteButton) {
      voteButton.disabled = true;
      try {
        await voteCollabEntry(selectedTapeId, voteButton.dataset.tapeVote, voteButton.dataset.tapeVoted !== 'true');
        tapeEntries = await loadCollabEntries(selectedTapeId);
        renderCollab();
      } catch (error) {
        voteButton.disabled = false;
        setStatus('#collab-status', error.message || 'Não foi possível votar.', true);
      }
      return;
    }

    const removeEntry = event.target.closest('[data-tape-remove-entry]');
    if (removeEntry) {
      try {
        await removeCollabEntry(selectedTapeId, removeEntry.dataset.tapeRemoveEntry);
        tapeEntries = await loadCollabEntries(selectedTapeId);
        renderCollab();
      } catch (error) { setStatus('#collab-status', error.message || 'Não foi possível retirar.', true); }
      return;
    }

    const removeParticipant = event.target.closest('[data-tape-remove-participant]');
    if (removeParticipant) {
      try {
        await removeFromCollabTape(selectedTapeId, removeParticipant.dataset.tapeRemoveParticipant);
        await refreshTapes(true);
      } catch (error) { setStatus('#collab-status', error.message || 'Não foi possível remover.', true); }
      return;
    }

    if (event.target.closest('[data-tape-close]')) {
      try {
        await closeCollabTape(selectedTapeId);
        await refreshTapes(true);
        context?.showToast?.('Fita da turma encerrada, na ordem dos votos.');
      } catch (error) { setStatus('#collab-status', error.message || 'Não foi possível encerrar.', true); }
      return;
    }

    if (event.target.closest('[data-tape-leave]')) {
      try {
        // Retira as próprias indicações antes de sair; votos dados ficam
        // fora do ranking porque só contam participantes atuais.
        const mine = tapeEntries.filter((entry) => entry.suggesterId === profile()?.ritmixelId);
        for (const entry of mine) await removeCollabEntry(selectedTapeId, entry.id).catch(() => {});
        await removeFromCollabTape(selectedTapeId, profile().ritmixelId);
        selectedTapeId = '';
        await refreshTapes(true);
        context?.showToast?.('Você saiu da fita da turma.');
      } catch (error) { setStatus('#collab-status', error.message || 'Não foi possível sair.', true); }
      return;
    }

    if (event.target.closest('[data-tape-delete]')) {
      const tape = tapes.find((item) => item.id === selectedTapeId);
      if (!canDeleteCollabTape(tape, profile()?.ritmixelId)) return;
      pendingDeleteTapeId = tape.id;
      renderCollab();
      document.querySelector('[data-tape-delete-cancel]')?.focus();
      return;
    }

    if (event.target.closest('[data-tape-delete-cancel]')) {
      pendingDeleteTapeId = '';
      renderCollab();
      document.querySelector('[data-tape-delete]')?.focus();
      return;
    }

    if (event.target.closest('[data-tape-delete-confirm]')) {
      const tape = tapes.find((item) => item.id === selectedTapeId);
      if (!canDeleteCollabTape(tape, profile()?.ritmixelId) || deletingTapeId) return;
      deletingTapeId = tape.id;
      renderCollab();
      try {
        stopTapeWatcher();
        await deleteCollabTape(tape.id);
        tapes = tapes.filter((item) => item.id !== tape.id);
        tapeEntries = [];
        pendingDeleteTapeId = '';
        selectedTapeId = tapes[0]?.id || '';
        deletingTapeId = '';
        renderCollab();
        context?.showToast?.('Fita da turma excluída para todo mundo.');
        await refreshTapes(true);
      } catch (error) {
        deletingTapeId = '';
        renderCollab();
        setStatus('#collab-status', error.message || 'Não foi possível excluir a fita. Nada foi apagado; tente de novo.', true);
        watchSelectedTape();
      }
      return;
    }

    if (event.target.closest('[data-tape-play]')) {
      const tape = tapes.find((item) => item.id === selectedTapeId);
      const ranked = tape ? rankCollabEntries(tapeEntries, tape.participantIds) : [];
      context?.addTracks?.(ranked.map((entry) => entry.track), { replaceQueue: true });
    }
  });

  document.addEventListener('submit', async (event) => {
    if (event.target.id === 'capsule-form') {
      event.preventDefault();
      const submit = $('#capsule-submit');
      submit.disabled = true;
      setStatus('#capsule-status', 'Lacrando sua cápsula…');
      try {
        const track = await trackFromInput($('#capsule-link')?.value, $('#capsule-current')?.checked);
        const created = await createTimeCapsule({
          recipientId: $('#capsule-recipient')?.value,
          track,
          message: $('#capsule-message')?.value || '',
          test: $('#capsule-test')?.checked === true,
        });
        await refreshCapsules(true);
        context?.showToast?.(`Cápsula lacrada. Abre em ${formatDate(created.opensAt)}.`);
      } catch (error) {
        submit.disabled = false;
        setStatus('#capsule-status', error.message || 'Não foi possível lacrar a cápsula.', true);
      }
      return;
    }

    if (event.target.id === 'collab-create-form') {
      event.preventDefault();
      try {
        selectedTapeId = await createCollabTape($('#collab-title')?.value || '');
        await refreshTapes(true);
        context?.showToast?.('Fita da turma criada. Convide os amigos e comecem a indicar.');
      } catch (error) { context?.showToast?.(error.message || 'Não foi possível criar a fita.', true); }
      return;
    }

    if (event.target.id === 'collab-invite-form') {
      event.preventDefault();
      try {
        await inviteToCollabTape(selectedTapeId, $('#collab-invite-select')?.value);
        await refreshTapes(true);
        context?.showToast?.('Amigo convidado para a fita.');
      } catch (error) { setStatus('#collab-status', error.message || 'Não foi possível convidar.', true); }
      return;
    }

    if (event.target.id === 'collab-entry-form') {
      event.preventDefault();
      try {
        const track = await trackFromInput($('#collab-entry-link')?.value, $('#collab-entry-current')?.checked);
        await addCollabEntry(selectedTapeId, track);
        tapeEntries = await loadCollabEntries(selectedTapeId);
        renderCollab();
        context?.showToast?.('Música indicada. Agora é torcer pelos votos.');
      } catch (error) { setStatus('#collab-status', error.message || 'Não foi possível indicar.', true); }
    }
  });

  document.addEventListener('change', (event) => {
    if (event.target.id === 'capsule-test') {
      const note = $('#capsule-date-note');
      if (note) {
        note.innerHTML = event.target.checked
          ? 'Cápsula de <strong>teste</strong>: abre em 1 minuto, só para conferir o fluxo. Ela fica marcada como teste.'
          : `Sem o teste, ela abre em <strong>${escapeHtml(formatDate(capsuleOpensAt(new Date())))}</strong>, daqui a um ano. Quem recebe vê que a cápsula existe, mas não vê música nem recado antes da data.`;
      }
    }
  });
}

export function refreshFourFeatures({ capsules: refreshCapsuleList = false, tapes: refreshTapeList = false } = {}) {
  if (!profile()) {
    capsules = { received: [], sent: [] };
    capsuleContents = new Map();
    capsulesLoadedFor = '';
    stopTapeWatcher();
    tapes = [];
    tapeEntries = [];
    tapesLoadedFor = '';
    selectedTapeId = '';
    pendingDeleteTapeId = '';
    deletingTapeId = '';
    passportData = null;
    shelfData = [];
    showcaseLoadedFor = '';
    showcaseSavedKey = '';
    renderCapsules();
    renderCollab();
    renderPassport();
    renderShelf();
    return;
  }
  if (refreshCapsuleList) void refreshCapsules();
  else renderCapsules();
  if (refreshTapeList) void refreshTapes();
  else renderCollab();
  void refreshShowcase();
}

export function openCapsulePanel() { void refreshCapsules(true); }
export function openCollabPanel() { void refreshTapes(true); }
export function openPassportPanel() { void refreshShowcase(); }
