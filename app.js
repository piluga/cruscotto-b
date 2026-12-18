// CRUSCOTTO_RESTYLING_V1 — interfaccia a schede: Oggi, Vendite, Clienti, Magazzino, Altro.
// Sola lettura: nessuna scrittura su Firebase. Testi dei dati sempre tramite textContent.
import { firebaseConfig } from './firebase-config.js?v=sicurezza-1';
import { creaClient } from './firebase-client.js?v=nuovi-clienti-v1-20261218';
import { riepiloga, contaNuoviClienti, testoNuovi } from './dati.js?v=nuovi-clienti-v1-20261218';

const client = creaClient(firebaseConfig);
const el = id => document.getElementById(id);
const euro = valore => valore.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });
const giorno = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
let dataOsservata = new Date(), richiesta = null, versione = 0, dati = null, loginVersione = 0;
let analisiDatiGiorno = null, vista = 'oggi', filtro = 'tutte', chiusuraFoglio = null;
// CRUSCOTTO_ARCHIVI_V1: Clienti, Magazzino e Chiusure Z caricati solo all'apertura.
const MODULO_ARCHIVI = './consultazione.js?v=nuovi-clienti-v1-20261218';
let archiviMontati = new Set(), moduloArchiviUsato = false, schedaClienti = null;
const leggiArchivio = nome => client.leggiArchivio(nome);
// CRUSCOTTO_NUOVI_CLIENTI_V1: il primo acquisto lo riconosce la cassa, qui si contano solo i segni ricevuti.
async function nuoviClienti() {
    const oggi = giorno(new Date());
    const n = contaNuoviClienti(await client.leggiVenditeMese(oggi.slice(0, 7)), oggi);
    return { oggi: testoNuovi(n.oggi), mese: testoNuovi(n.mese), mancanti: n.mese.mancanti };
}
async function montaArchivio(nomeVista, contenitore) {
    contenitore.textContent = 'Caricamento…';
    try {
        moduloArchiviUsato = true;
        const mod = await import(MODULO_ARCHIVI);
        if (!client.autenticato || !contenitore.isConnected) return;
        const monta = { clienti: mod.montaClienti, magazzino: mod.montaMagazzino, chiusure: mod.montaChiusure }[nomeVista];
        const scheda = monta(contenitore, { leggi: leggiArchivio, autenticato: () => client.autenticato, nuovi: nuoviClienti });
        if (nomeVista === 'clienti') schedaClienti = scheda;
    } catch (err) {
        archiviMontati.delete(nomeVista);
        contenitore.textContent = 'Sezione non disponibile. ' + (err?.message || '');
    }
}
// CRUSCOTTO_USCITE_V1: richiesta di uscita, registrata poi dalla cassa.
async function apriUscita(contenitore) {
    contenitore.textContent = 'Caricamento…';
    try {
        const mod = await import('./uscite.js?v=uscite-v1-20261210');
        if (!client.autenticato || !contenitore.isConnected) return;
        mod.montaUscita(contenitore, { crea: r => client.creaRichiestaUscita(r), leggi: leggiArchivio, autenticato: () => client.autenticato });
    } catch (err) { contenitore.textContent = 'Sezione non disponibile. ' + (err?.message || ''); }
}
function svuotaArchivi() {
    archiviMontati = new Set(); schedaClienti = null;
    el('contenuto-clienti').replaceChildren(); el('contenuto-magazzino').replaceChildren();
    if (moduloArchiviUsato) import(MODULO_ARCHIVI).then(mod => mod.svuota()).catch(() => {});
}
const totaliPassati = new Map(); // giorno passato -> incasso totale, per il confronto settimanale

// Icone statiche (mai dati ricevuti): tratto 2px, colore ereditato.
const SVG = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICONE = {
    oggi: SVG('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>'),
    vendite: SVG('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>'),
    clienti: SVG('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.8.7 2.8 2.4 3 5.2"/>'),
    magazzino: SVG('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>'),
    altro: SVG('<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>'),
    aggiorna: SVG('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>'),
    sinistra: SVG('<path d="M15 5l-7 7 7 7"/>'),
    destra: SVG('<path d="M9 5l7 7-7 7"/>'),
    giu: SVG('<path d="M6 9l6 6 6-6"/>'),
    andamento: SVG('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'),
    analisi: SVG('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
    prodotti: SVG('<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/>'),
    ruota: SVG('<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>'),
    chiusure: SVG('<path d="M7 3h10v18H7z"/><path d="M10 8h4M10 12h4M10 16h2"/>'),
    uscita: SVG('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M12 10v4M10 12h4"/>'),
    installa: SVG('<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>'),
    info: SVG('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
    lucchetto: SVG('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    logo: SVG('<path d="M4 19V11M10 19V5M16 19v-6M22 19H2" stroke="#fff"/>')
};
function icona(nome, classe = 'icona') {
    const s = document.createElement('span'); s.className = classe; s.setAttribute('aria-hidden', 'true');
    s.innerHTML = ICONE[nome]; return s;
}
function nodo(tag, testo, classe) {
    const n = document.createElement(tag); n.textContent = testo;
    if (classe) n.className = classe;
    return n;
}
function riga(sinistra, destra, classeDestra = '') {
    const r = nodo('div', '', 'riga');
    r.append(typeof sinistra === 'string' ? nodo('span', sinistra) : sinistra);
    r.append(typeof destra === 'string' ? nodo('strong', destra, classeDestra) : destra);
    return r;
}
function stato(testo, errore = false) {
    el('stato-dati').textContent = testo;
    el('stato-dati').classList.toggle('errore', errore);
}
function etichetta() {
    const opzioni = { weekday: 'long', day: 'numeric', month: 'long' };
    if (dataOsservata.getFullYear() !== new Date().getFullYear()) opzioni.year = 'numeric';
    const testo = dataOsservata.toLocaleDateString('it-IT', opzioni);
    el('label-data').textContent = testo.charAt(0).toUpperCase() + testo.slice(1);
}

// ---------- Stato della pagina ----------
function chiudiFogli() {
    el('modal-dettaglio-operatore').hidden = true;
    if (chiusuraFoglio) { chiusuraFoglio(); chiusuraFoglio = null; }
    el('foglio').hidden = true; el('foglio-corpo').replaceChildren();
}
function pulisci() {
    dati = null; analisiDatiGiorno = null;
    for (const id of ['totale', 'contanti', 'pos', 'scontrini', 'media', 'entrate', 'uscite']) el('ui-' + id).textContent = '—';
    el('ui-confronto').textContent = ''; el('ui-confronto').className = 'confronto';
    for (const id of ['lista-operatori', 'lista-dettaglio-operatore', 'lista-vendite']) el(id).replaceChildren();
    el('vendite-conteggio').textContent = '';
    el('titolo-modale-operatore').textContent = 'Dettaglio operatore';
    chiudiFogli();
    el('badge-live').hidden = true;
}
function annullaRichiesta() {
    versione++; richiesta?.abort(); richiesta = null;
    el('btn-manuale').disabled = false; el('btn-manuale').classList.remove('gira');
}
function mostraLogin(messaggio = '', terminaSessione = true) {
    loginVersione++; annullaRichiesta(); if (terminaSessione) client.esci(); pulisci(); svuotaArchivi();
    el('login-panel').hidden = false; el('main-container').hidden = true; el('sessione').hidden = true;
    el('cruscotto-bottom-nav').hidden = true;
    el('giorno-prima').disabled = true; el('giorno-dopo').disabled = true;
    el('login-password').value = ''; el('utente').textContent = ''; el('avatar').textContent = '';
    el('login-stato').textContent = messaggio || (client.configurato ? '' : 'Configurazione Firebase da completare prima dell’accesso.');
    el('btn-accedi').disabled = !client.configurato;
    stato('');
}
function entra(email) {
    el('login-panel').hidden = true; el('main-container').hidden = false; el('sessione').hidden = false;
    el('cruscotto-bottom-nav').hidden = false;
    el('utente').textContent = email; el('avatar').textContent = email.trim().charAt(0);
    el('login-stato').textContent = '';
    el('giorno-prima').disabled = false; el('giorno-dopo').disabled = false;
    mostraVista('oggi');
}

// ---------- Vista Oggi ----------
function dettaglio(nome) {
    if (!client.autenticato || !dati) return;
    el('titolo-modale-operatore').textContent = nome;
    const lista = el('lista-dettaglio-operatore'); lista.replaceChildren();
    for (const m of [...dati.operatori.get(nome).movimenti].sort((a, b) => a.ora.localeCompare(b.ora))) {
        const sinistra = nodo('span', '');
        sinistra.append(nodo('span', m.ora, 'movimento-ora'), nodo('span', m.desc));
        sinistra.title = m.desc;
        lista.append(riga(sinistra, (m.tipo === 'USCITA' ? '− ' : '+ ') + euro(m.totale), m.tipo === 'USCITA' ? 'negativo' : ''));
    }
    el('modal-dettaglio-operatore').hidden = false; el('chiudi-dettaglio').focus();
}
function mostra(d) {
    dati = d;
    for (const id of ['totale', 'contanti', 'pos', 'media', 'entrate', 'uscite']) el('ui-' + id).textContent = euro(d[id]);
    el('ui-scontrini').textContent = d.scontrini;
    const operatori = el('lista-operatori'); operatori.replaceChildren();
    for (const [nome, op] of [...d.operatori].sort((a, b) => b[1].totale - a[1].totale)) {
        if (['CASSA / EXTRA', 'Sconosciuto'].includes(nome)) continue;
        const destra = nodo('span', '', 'destra');
        const button = nodo('button', 'Dettagli', 'btn-testo'); button.type = 'button';
        button.addEventListener('click', () => dettaglio(nome));
        destra.append(nodo('strong', euro(op.totale)), button);
        operatori.append(riga(nome, destra));
    }
    if (!operatori.children.length) operatori.append(nodo('p', 'Nessuna vendita per operatore', 'vuoto'));
    el('badge-live').hidden = giorno(dataOsservata) !== giorno(new Date());
    mostraVendite();
}
async function confronta(data, turno) {
    const box = el('ui-confronto');
    const precedente = new Date(dataOsservata); precedente.setDate(precedente.getDate() - 7);
    const chiave = giorno(precedente);
    try {
        let totale = totaliPassati.get(chiave);
        if (totale === undefined) {
            totale = riepiloga(await client.leggiGiorno(chiave)).totale;
            if (chiave < giorno(new Date())) totaliPassati.set(chiave, totale);
        }
        if (turno !== versione || !dati || giorno(dataOsservata) !== data) return;
        const nome = precedente.toLocaleDateString('it-IT', { weekday: 'long' });
        if (totale === 0) { box.textContent = `Nessun incasso ${nome} scorso`; box.className = 'confronto'; return; }
        const delta = (dati.totale - totale) / Math.abs(totale) * 100;
        const pct = Math.abs(delta).toLocaleString('it-IT', { maximumFractionDigits: 0 });
        box.textContent = `${delta >= 0 ? '▲ +' : '▼ −'}${pct}% rispetto a ${nome} scorso (${euro(totale)})`;
        box.className = 'confronto ' + (delta >= 0 ? 'positivo' : 'negativo');
    } catch {
        if (turno === versione) { box.textContent = ''; box.className = 'confronto'; }
    }
}

// ---------- Vista Vendite ----------
const FILTRI = [['tutte', 'Tutte'], ['contanti', 'Contanti'], ['pos', 'POS'], ['nuovi', 'Nuovi clienti'], ['resi', 'Resi'], ['movimenti', 'Entrate e uscite']];
function passaFiltro(r) {
    if (filtro === 'contanti') return r.tipo === 'VENDITA' && r.contanti !== 0;
    if (filtro === 'pos') return r.tipo === 'VENDITA' && r.pos !== 0;
    if (filtro === 'nuovi') return r.nuovoCliente === true;
    if (filtro === 'resi') return r.tipo === 'VENDITA' && r.reso;
    if (filtro === 'movimenti') return r.tipo !== 'VENDITA';
    return true;
}
function importoArticolo(a) {
    const n = Number(a.IMPORTO ?? (a.prezzo != null ? Number(a.prezzo) * Number(a.qta ?? 1) : NaN));
    return Number.isFinite(n) ? n : null;
}
function schedaVendita(r) {
    const box = nodo('div', '', 'vendita');
    const testa = document.createElement('button'); testa.type = 'button'; testa.setAttribute('aria-expanded', 'false');
    const info = nodo('span', '', 'vendita-info');
    const titolo = nodo('span', `${r.ora} · ${r.operatore}`, 'vendita-titolo');
    const dettagli = [];
    let importo, classe = '';
    if (r.tipo === 'VENDITA') {
        dettagli.push(r.contanti !== 0 && r.pos !== 0 ? 'Misto' : r.pos !== 0 ? 'POS' : 'Contanti');
        if (r.cliente) dettagli.push(r.cliente);
        if (r.puntiCaricati) dettagli.push(`+${r.puntiCaricati} punti`);
        if (r.puntiScaricati) dettagli.push(`−${r.puntiScaricati} punti`);
        if (r.reso) titolo.append(nodo('span', 'Reso', 'etichetta-tipo reso'));
        if (r.nuovoCliente) { box.classList.add('nuovo'); titolo.append(nodo('span', 'Nuovo cliente', 'etichetta-tipo nuovo')); }
        importo = euro(r.totale); if (r.totale < 0) classe = 'negativo'; else if (r.nuovoCliente) classe = 'positivo';
    } else {
        titolo.append(nodo('span', r.tipo === 'USCITA' ? 'Uscita' : 'Entrata', 'etichetta-tipo'));
        dettagli.push(r.desc);
        importo = (r.tipo === 'USCITA' ? '− ' : '+ ') + euro(r.totale); classe = r.tipo === 'USCITA' ? 'negativo' : 'positivo';
    }
    info.append(titolo, nodo('span', dettagli.join(' · '), 'vendita-sotto'));
    const destra = nodo('span', '', 'vendita-importo ' + classe);
    destra.append(nodo('span', importo));
    if (r.tipo === 'VENDITA') destra.append(icona('giu'));
    testa.append(info, destra);
    box.append(testa);
    if (r.tipo !== 'VENDITA') { testa.disabled = true; testa.style.cursor = 'default'; return box; }
    const corpo = nodo('div', '', 'vendita-dettaglio'); corpo.hidden = true;
    testa.addEventListener('click', () => {
        const aperto = testa.getAttribute('aria-expanded') !== 'true';
        testa.setAttribute('aria-expanded', String(aperto)); corpo.hidden = !aperto;
        if (aperto && !corpo.children.length) {
            if (!r.articoli.length) corpo.append(nodo('p', 'Articoli non ancora sincronizzati dalla cassa.', 'vuoto'));
            for (const a of r.articoli) {
                if (!a || typeof a !== 'object') continue;
                const qta = Number(a.QUANTITA ?? a.qta ?? 1);
                const descrizione = String(a.DESCRIZIONE ?? a.descrizione ?? a.ARTICOLO ?? 'Articolo');
                const valore = importoArticolo(a);
                const sinistra = nodo('span', descrizione + (Number.isFinite(qta) && qta !== 1 ? ` × ${qta}` : ''));
                const speciale = valore !== null && valore < 0;
                if (speciale) sinistra.className = 'secondario';
                corpo.append(riga(sinistra, valore === null ? '—' : euro(valore), speciale ? 'secondario' : ''));
            }
            if (r.contanti !== 0 && r.pos !== 0) corpo.append(riga(nodo('span', 'Pagato', 'secondario'), `${euro(r.contanti)} contanti · ${euro(r.pos)} POS`, 'secondario'));
        }
    });
    box.append(corpo);
    return box;
}
function mostraVendite() {
    const lista = el('lista-vendite'); lista.replaceChildren();
    el('filtri-vendite').querySelector('[data-filtro="nuovi"]').textContent = 'Nuovi clienti' + (dati ? ': ' + (testoNuovi(dati.nuoviClienti) ?? '—') : '');
    if (!dati) return;
    const tutte = dati.registrazioni;
    const vendite = tutte.filter(r => r.tipo === 'VENDITA').length;
    el('vendite-conteggio').textContent = `${vendite} ${vendite === 1 ? 'vendita' : 'vendite'}`;
    const visibili = tutte.filter(passaFiltro).sort((a, b) => b.ora.localeCompare(a.ora));
    for (const r of visibili) lista.append(schedaVendita(r));
    const mancanti = dati.nuoviClienti.mancanti;
    if (filtro === 'nuovi' && mancanti) lista.append(nodo('p', mancanti === 1 ? 'Per 1 vendita di questa giornata il dato della cassa non è disponibile.' :
        `Per ${mancanti} vendite di questa giornata il dato della cassa non è disponibile.`, 'vuoto'));
    else if (!visibili.length) lista.append(nodo('p', filtro === 'tutte' ? 'Nessuna vendita in questa giornata.' : 'Nessuna voce con questo filtro.', 'vuoto'));
}
function preparaFiltri() {
    const box = el('filtri-vendite');
    for (const [chiave, testo] of FILTRI) {
        const b = nodo('button', testo); b.type = 'button'; b.dataset.filtro = chiave;
        b.setAttribute('aria-pressed', String(chiave === filtro));
        b.addEventListener('click', () => {
            filtro = chiave;
            for (const x of box.children) x.setAttribute('aria-pressed', String(x.dataset.filtro === filtro));
            mostraVendite();
        });
        box.append(b);
    }
}

// ---------- Caricamento ----------
async function aggiorna() {
    if (!client.autenticato) return;
    annullaRichiesta();
    const turno = versione, data = giorno(dataOsservata);
    richiesta = new AbortController();
    el('btn-manuale').disabled = true; el('btn-manuale').classList.add('gira');
    pulisci(); stato('Caricamento degli incassi…');
    try {
        const risultati = await client.leggiGiorno(data, { signal: richiesta.signal });
        if (turno !== versione) return;
        const riepilogo = riepiloga(risultati);
        mostra(riepilogo);
        analisiDatiGiorno = risultati;
        stato((riepilogo.scontrini === 0 && riepilogo.operatori.size === 0 ? 'Nessun movimento per questa giornata. ' : '') + 'Aggiornato alle ' + new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }));
        confronta(data, turno);
    } catch (error) {
        if (turno !== versione) return;
        pulisci();
        if (error.code === 'SESSIONE') mostraLogin(error.message);
        else stato(error.message || 'Impossibile caricare i dati. Riprova.', true);
    } finally {
        if (turno === versione) { richiesta = null; el('btn-manuale').disabled = false; el('btn-manuale').classList.remove('gira'); }
    }
}
function cambiaGiorno(delta) {
    if (!client.autenticato) return;
    dataOsservata.setDate(dataOsservata.getDate() + delta); etichetta(); aggiorna();
}

// ---------- Navigazione ----------
const VISTE = [['oggi', 'Oggi'], ['vendite', 'Vendite'], ['clienti', 'Clienti'], ['magazzino', 'Magazzino'], ['altro', 'Altro']];
// CRUSCOTTO_PAGINE_V1: le sezioni sono pagine affiancate in una striscia che si sposta, come nelle app.
// Ogni pagina scorre per conto suo e solo se il contenuto non ci sta; la testata della data è condivisa
// da Oggi e Vendite e si sposta insieme a loro.
const ORDINE = VISTE.map(([chiave]) => chiave);
function preparaVista(nome) {
    if ((nome === 'clienti' || nome === 'magazzino') && !archiviMontati.has(nome)) {
        archiviMontati.add(nome); montaArchivio(nome, el('contenuto-' + nome));
    }
}
// dx: spostamento del dito in pixel (0 a riposo). animato: scivola fino alla posizione invece di saltarci.
function posiziona(dx = 0, animato = false) {
    const i = ORDINE.indexOf(vista), pagine = el('pagine'), testata = el('testata-data');
    for (const n of [pagine, testata]) n.classList.toggle('animato', animato);
    if (!dx) {
        pagine.style.transform = `translate3d(${-i * 100}%, 0, 0)`;
        testata.style.transform = `translate3d(${i <= 1 ? 0 : -(i - 1) * 100}%, 0, 0)`;
        return;
    }
    const w = pagine.clientWidth, spostamento = -i * w + dx;
    pagine.style.transform = `translate3d(${spostamento}px, 0, 0)`;
    // La testata resta ferma tra Oggi e Vendite e accompagna Vendite verso Clienti (o Oggi oltre il bordo).
    testata.style.transform = `translate3d(${spostamento > 0 ? spostamento : Math.min(0, spostamento + w)}px, 0, 0)`;
}
function mostraVista(nome, animato = false) {
    vista = nome;
    for (const [chiave] of VISTE) el('vista-' + chiave).inert = chiave !== nome;
    el('testata-data').inert = !['oggi', 'vendite'].includes(nome);
    for (const b of el('cruscotto-bottom-nav').children) {
        if (b.dataset.vista === nome) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
    preparaVista(nome);
    if (nome === 'clienti') schedaClienti?.aggiornaNuovi();
    posiziona(0, animato);
}
function preparaNavigazione() {
    const nav = el('cruscotto-bottom-nav');
    for (const [chiave, testo] of VISTE) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'cruscotto-bottom-tab';
        b.dataset.vista = chiave; b.append(icona(chiave), nodo('span', testo));
        b.addEventListener('click', () => {
            if (el('main-container').hidden) return;
            // Toccare la sezione già aperta la riporta all'inizio, come nelle app.
            if (chiave === vista) el('vista-' + chiave).scrollTo({ top: 0, behavior: 'smooth' }); else mostraVista(chiave);
        });
        nav.append(b);
    }
}
function apriFoglio(titolo, popola) {
    chiudiFogli();
    el('foglio-titolo').textContent = titolo;
    el('foglio').hidden = false; el('foglio-chiudi').focus();
    popola(el('foglio-corpo'));
}
function avviso(contenitore, titolo, testo) {
    const box = nodo('div', '', 'avviso'); const corpo = nodo('div', '');
    corpo.append(nodo('strong', titolo), nodo('span', testo));
    box.append(icona('lucchetto'), corpo); contenitore.replaceChildren(box);
}

// ---------- Altro ----------
let installazione = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function voceMenu(nome, testo, azione, badge) {
    const b = document.createElement('button'); b.type = 'button';
    b.append(icona(nome), nodo('span', testo, 'testo'));
    if (badge) b.append(nodo('span', badge, 'badge'));
    b.append(icona('destra', 'icona freccia'));
    b.addEventListener('click', azione);
    return b;
}
function apriAndamento() {
    apriFoglio('Andamento incassi', async corpo => {
        corpo.textContent = 'Caricamento…';
        try {
            const mod = await import('./andamento-incassi.js?v=restyling-v1-20261209');
            if (!corpo.isConnected || el('foglio').hidden || !client.autenticato) return;
            corpo.replaceChildren();
            chiusuraFoglio = mod.montaAndamento(corpo, {
                leggiIntervallo: (dal, al, opts) => client.leggiIntervallo(dal, al, opts),
                riepiloga, autenticato: () => client.autenticato
            });
        } catch (err) {
            if (corpo.isConnected) corpo.textContent = 'Andamento non disponibile. ' + (err?.message || '');
        }
    });
}
function apriAnalisi() {
    apriFoglio('Analisi avanzata', async corpo => {
        corpo.textContent = 'Caricamento…';
        try {
            const mod = await import('./analisi-avanzata.js?v=restyling-v1-20261209');
            if (el('foglio').hidden) return;
            if (!analisiDatiGiorno) throw new Error('Nessun dato per la giornata selezionata. Aggiorna e riprova.');
            mod.renderAnalisi(corpo, analisiDatiGiorno);
        } catch (err) {
            corpo.textContent = 'Analisi non disponibile. ' + (err?.message || '');
        }
    });
}
function apriProdotti() {
    apriFoglio('Prodotti più venduti', corpo => {
        corpo.append(nodo('p', 'Giornata: ' + el('label-data').textContent, 'nota-modulo'));
        if (!dati) { corpo.append(nodo('p', 'Nessun dato per la giornata selezionata. Aggiorna e riprova.', 'vuoto')); return; }
        const prodotti = nodo('div', '', 'righe'); prodotti.id = 'lista-prodotti';
        [...dati.prodotti].sort((a, b) => b[1] - a[1]).slice(0, 20).forEach(([nome, qta], i) => {
            const sinistra = nodo('span', ''); sinistra.append(nodo('span', String(i + 1), 'rango'), nodo('span', nome));
            prodotti.append(riga(sinistra, `${qta} pz`));
        });
        if (!prodotti.children.length) prodotti.append(nodo('p', 'Nessun prodotto venduto', 'vuoto'));
        corpo.append(prodotti);
    });
}
function apriInfo() {
    apriFoglio('Informazioni', corpo => {
        const righe = nodo('div', '', 'righe');
        righe.append(
            riga('Account', el('utente').textContent || '—'),
            riga('Giornata', el('label-data').textContent),
            riga('Ultimo aggiornamento', el('stato-dati').textContent || '—'),
            riga('Connessione', navigator.onLine ? 'Online' : 'Offline'),
            riga('App', standalone() ? 'Installata' : 'Nel browser'));
        corpo.append(righe);
    });
}
function preparaAltro() {
    const menu = el('menu-altro');
    const installa = voceMenu('installa', 'Installa app', async () => {
        if (!installazione) return;
        const prompt = installazione; installazione = null; installa.hidden = true;
        try { await prompt.prompt(); await prompt.userChoice; } catch {}
    });
    installa.hidden = true;
    menu.append(
        voceMenu('andamento', 'Andamento incassi', apriAndamento),
        voceMenu('prodotti', 'Prodotti più venduti', apriProdotti),
        voceMenu('analisi', 'Analisi avanzata', apriAnalisi),
        voceMenu('chiusure', 'Chiusure Z', () => apriFoglio('Chiusure Z', c => montaArchivio('chiusure', c))),
        voceMenu('uscita', 'Nuova uscita di cassa', () => apriFoglio('Nuova uscita di cassa', apriUscita)),
        voceMenu('info', 'Informazioni', apriInfo),
        installa);
    window.addEventListener('beforeinstallprompt', event => {
        event.preventDefault(); installazione = event;
        if (!standalone()) installa.hidden = false;
    });
    window.addEventListener('appinstalled', () => { installazione = null; installa.hidden = true; el('stato-pwa').textContent = 'Cruscotto installato.'; });
    if (!standalone() && !window.isSecureContext) el('stato-pwa').textContent = 'Installazione disponibile solo su HTTPS o localhost.';
}

// ---------- Eventi ----------
el('login-form').addEventListener('submit', async event => {
    event.preventDefault();
    const turno = ++loginVersione;
    el('btn-accedi').disabled = true; el('login-stato').textContent = 'Accesso in corso…';
    const email = el('login-email').value, password = el('login-password').value;
    el('login-password').value = '';
    try {
        await client.accedi(email, password, el('resta-connesso').checked);
        if (turno !== loginVersione) return;
        entra(email.trim());
        await aggiorna();
    } catch (error) { if (turno === loginVersione) el('login-stato').textContent = error.message; }
    finally { if (turno === loginVersione) el('btn-accedi').disabled = !client.configurato; }
});
el('btn-esci').addEventListener('click', () => mostraLogin('Accesso terminato.'));
el('giorno-prima').addEventListener('click', () => cambiaGiorno(-1));
el('giorno-dopo').addEventListener('click', () => cambiaGiorno(1));
el('btn-manuale').addEventListener('click', aggiorna);
el('chiudi-dettaglio').addEventListener('click', () => { el('modal-dettaglio-operatore').hidden = true; });
el('foglio-chiudi').addEventListener('click', chiudiFogli);
for (const id of ['modal-dettaglio-operatore', 'foglio']) el(id).addEventListener('click', e => { if (e.target.id === id) chiudiFogli(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') chiudiFogli(); });
// CRUSCOTTO_NATIVA_V1: niente menu del tocco lungo, selezione o trascinamento fuori dai campi di testo.
const campoTesto = t => t instanceof Element && !!t.closest('input, textarea');
for (const tipo of ['contextmenu', 'selectstart', 'dragstart']) document.addEventListener(tipo, e => { if (!campoTesto(e.target)) e.preventDefault(); });
// Niente zoom: iOS ignora user-scalable, quindi si ferma anche il gesto a due dita.
for (const tipo of ['gesturestart', 'gesturechange']) document.addEventListener(tipo, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
// CRUSCOTTO_SWIPE_V1: scorrendo in orizzontale si passa alla sezione accanto, con la pagina che segue il dito.
// Il giorno si cambia con le frecce o scorrendo sulla barra della data.
let trascina = null;
// Vale su tutta la parte centrale dello schermo, anche sotto contenuti brevi; non su barre, fogli e campi.
const fuoriSwipe = t => !(t instanceof Element) || !!t.closest('input, textarea, select, .filtri, #barra-data, .topbar, #cruscotto-bottom-nav, .foglio-sfondo, #login-panel, .avviso-aggiornamento, .solo-verticale');
const sheetAperto = () => !el('foglio').hidden || !el('modal-dettaglio-operatore').hidden;
document.addEventListener('touchstart', e => {
    trascina = null;
    if (e.touches.length !== 1 || el('main-container').hidden || fuoriSwipe(e.target) || sheetAperto()) return;
    const t = e.touches[0], ora = performance.now();
    // Se la striscia sta ancora scivolando, la si riprende da dove si trova: niente salti.
    const pagine = el('pagine'), w = pagine.clientWidth;
    const attuale = new DOMMatrixReadOnly(getComputedStyle(pagine).transform).m41;
    const base = attuale + ORDINE.indexOf(vista) * w;
    trascina = { x: t.clientX - base, y: t.clientY, dx: base, asse: Math.abs(base) > 1 ? 'x' : null, xPrima: t.clientX, tPrima: ora, velocita: 0 };
    if (trascina.asse === 'x') posiziona(base);
}, { passive: true });
document.addEventListener('touchmove', e => {
    if (!trascina || e.touches.length !== 1) return;
    const t = e.touches[0], dx = t.clientX - trascina.x, dy = t.clientY - trascina.y;
    if (!trascina.asse) {
        if (Math.hypot(dx, dy) < 8) return;
        trascina.asse = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
    }
    if (trascina.asse !== 'x') return;
    if (e.cancelable) e.preventDefault(); // mentre si scorre di lato la pagina non sale e non scende
    const i = ORDINE.indexOf(vista), bordo = (dx > 0 && i === 0) || (dx < 0 && i === ORDINE.length - 1);
    const vicina = ORDINE[i + (dx < 0 ? 1 : -1)];
    if (vicina) preparaVista(vicina); // la pagina accanto è già pronta mentre entra
    trascina.dx = bordo ? dx / 4 : dx; // alla prima e all'ultima sezione la pagina resiste
    const ora = performance.now();
    trascina.velocita = .8 * ((t.clientX - trascina.xPrima) / Math.max(1, ora - trascina.tPrima)) + .2 * trascina.velocita;
    trascina.xPrima = t.clientX; trascina.tPrima = ora;
    posiziona(trascina.dx);
}, { passive: false });
function fineTrascina() {
    const s = trascina; trascina = null;
    if (!s || s.asse !== 'x') return;
    const larghezza = el('pagine').clientWidth, i = ORDINE.indexOf(vista);
    const avanti = s.dx < 0 && (s.dx < -larghezza * .35 || s.velocita < -.35);
    const indietro = s.dx > 0 && (s.dx > larghezza * .35 || s.velocita > .35);
    const prossima = avanti ? ORDINE[i + 1] : indietro ? ORDINE[i - 1] : null;
    if (prossima) mostraVista(prossima, true); else posiziona(0, true); // altrimenti torna al suo posto
}
document.addEventListener('touchend', fineTrascina, { passive: true });
document.addEventListener('touchcancel', () => { if (trascina?.asse === 'x') posiziona(0, true); trascina = null; }, { passive: true });
window.addEventListener('resize', () => { if (!trascina) posiziona(); });
let toccoData = null;
el('barra-data').addEventListener('touchstart', e => { const t = e.touches[0]; toccoData = { x: t.clientX, y: t.clientY }; }, { passive: true });
el('barra-data').addEventListener('touchend', e => {
    if (!toccoData) return;
    const t = e.changedTouches[0], dx = t.clientX - toccoData.x, dy = t.clientY - toccoData.y; toccoData = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) cambiaGiorno(dx < 0 ? 1 : -1);
}, { passive: true });
window.addEventListener('offline', () => { if (client.autenticato) { annullaRichiesta(); pulisci(); stato('Sei offline. Riconnettiti per consultare gli incassi.', true); } });
window.addEventListener('online', aggiorna);
// Aggiornamento automatico della giornata in corso, solo con la pagina visibile.
setInterval(() => { if (!document.hidden && !richiesta && giorno(dataOsservata) === giorno(new Date()) && el('foglio').hidden) aggiorna(); }, 30000);

// ---------- Avvio ----------
el('btn-manuale').append(icona('aggiorna'));
el('giorno-prima').append(icona('sinistra'));
el('giorno-dopo').append(icona('destra'));
document.querySelector('.accesso-logo').append(icona('logo'));
document.querySelector('#solo-verticale .icona').innerHTML = ICONE.ruota;
preparaNavigazione(); preparaFiltri(); preparaAltro();
// Le pagine Oggi e Vendite partono sotto la testata della data, qualunque sia la sua altezza.
const altezzaData = () => el('main-container').style.setProperty('--altezza-data', el('testata-data').offsetHeight + 'px');
if ('ResizeObserver' in window) new ResizeObserver(altezzaData).observe(el('testata-data')); else window.addEventListener('resize', altezzaData);
async function provaRipristino() {
    const recuperata = await client.ripristina();
    if (!recuperata) return;
    el('login-email').value = recuperata.email;
    entra(recuperata.email);
    await aggiorna();
}
etichetta(); mostraLogin('', false); provaRipristino().catch(console.warn);
// ---------- Aggiornamenti (CRUSCOTTO_AGGIORNAMENTI_V1) ----------
// Una versione nuova si scarica da sola e attende: l'avviso propone di applicarla subito.
// «Più tardi» la lascia in attesa: si applica alla chiusura completa dell'app, altrimenti l'avviso torna all'apertura.
const CONTROLLO_MINIMO = 10 * 60 * 1000;
let registrazioneSw = null, ultimoControllo = 0, avvisoRimandato = false, ricaricando = false;
function avvertenzeAggiornamento() {
    const avvertenze = [];
    const scritto = ['uscita-importo', 'uscita-descrizione'].some(id => document.getElementById(id)?.value.trim());
    const daConfermare = document.querySelector('.conferma-uscita') && !document.querySelector('.conferma-uscita').hidden;
    if (scritto || daConfermare) avvertenze.push('Hai un’uscita di cassa non ancora inviata: andrà persa.');
    if (client.autenticato && !client.persistente) avvertenze.push('Non hai attivato «Resta connesso»: dopo l’aggiornamento dovrai accedere di nuovo.');
    return avvertenze;
}
function mostraAvvisoAggiornamento() {
    if (avvisoRimandato || ricaricando || !registrazioneSw?.waiting || !navigator.serviceWorker.controller) return;
    el('agg-titolo').textContent = 'Aggiornamento disponibile';
    el('agg-dettaglio').textContent = 'È pronta una nuova versione del cruscotto.';
    el('agg-avvertenze').hidden = true; el('agg-avvertenze').replaceChildren();
    el('agg-ora').textContent = 'Aggiorna ora'; el('agg-dopo').textContent = 'Più tardi';
    el('avviso-aggiornamento').dataset.passo = 'proposta';
    el('avviso-aggiornamento').hidden = false;
}
function applicaAggiornamento() {
    const attesa = registrazioneSw?.waiting;
    if (!attesa) { el('avviso-aggiornamento').hidden = true; return; }
    ricaricando = true; el('agg-ora').disabled = true; el('agg-ora').textContent = 'Aggiornamento…';
    attesa.postMessage({ tipo: 'ATTIVA_AGGIORNAMENTO' });
}
function seguiInstallazione(reg) {
    const nuovo = reg.installing;
    nuovo?.addEventListener('statechange', () => { if (nuovo.state === 'installed') mostraAvvisoAggiornamento(); });
}
async function controllaAggiornamenti(forza = false) {
    if (!registrazioneSw || (!forza && Date.now() - ultimoControllo < CONTROLLO_MINIMO)) return;
    ultimoControllo = Date.now();
    try { await registrazioneSw.update(); } catch { /* offline: si riprova al prossimo ritorno in primo piano */ }
    mostraAvvisoAggiornamento();
}
el('agg-ora').addEventListener('click', () => {
    const passo = el('avviso-aggiornamento').dataset.passo;
    const avvertenze = passo === 'proposta' ? avvertenzeAggiornamento() : [];
    if (!avvertenze.length) { applicaAggiornamento(); return; }
    el('agg-titolo').textContent = 'Prima di aggiornare';
    el('agg-dettaglio').textContent = 'L’app si ricaricherà:';
    el('agg-avvertenze').replaceChildren(...avvertenze.map(a => nodo('li', a)));
    el('agg-avvertenze').hidden = false;
    el('agg-ora').textContent = 'Aggiorna comunque'; el('agg-dopo').textContent = 'Annulla';
    el('avviso-aggiornamento').dataset.passo = 'conferma';
});
el('agg-dopo').addEventListener('click', () => { avvisoRimandato = true; el('avviso-aggiornamento').hidden = true; });
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (ricaricando) location.reload(); });
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(reg => {
        registrazioneSw = reg; ultimoControllo = Date.now();
        reg.addEventListener('updatefound', () => seguiInstallazione(reg));
        seguiInstallazione(reg);
        mostraAvvisoAggiornamento();
    }).catch(() => {
        el('stato-pwa').textContent = 'Uso offline non disponibile; il cruscotto funziona comunque online.';
    });
    // Molti non chiudono mai l'app: si controlla anche al ritorno in primo piano, al massimo ogni 10 minuti.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) controllaAggiornamenti(); });
}
