// CRUSCOTTO_ARCHIVI_V1 — consultazione in sola lettura di rubrica ridotta, magazzino e chiusure Z.
// Caricato solo su richiesta dopo il login. Tutti i testi ricevuti passano da textContent.
const euro = v => Number(v).toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });
const numero = v => { const n = Number(v); return v === null || v === '' || !Number.isFinite(n) ? null : n; };
const testo = v => (v === null || v === undefined ? '' : String(v)).trim();
const cache = new Map(); // nome archivio -> { voci, quando }
let generazione = 0;

export function svuota() { cache.clear(); generazione++; }

function nodo(tag, contenuto, classe) {
    const n = document.createElement(tag); n.textContent = contenuto ?? '';
    if (classe) n.className = classe;
    return n;
}
function riga(sinistra, destra, classe = '') {
    const r = nodo('div', '', 'riga');
    r.append(typeof sinistra === 'string' ? nodo('span', sinistra) : sinistra);
    r.append(typeof destra === 'string' ? nodo('strong', destra, classe) : destra);
    return r;
}
function avviso(titolo, spiegazione) {
    const box = nodo('div', '', 'avviso'); const corpo = nodo('div', '');
    corpo.append(nodo('strong', titolo), nodo('span', spiegazione));
    box.append(corpo); return box;
}
const dataIt = s => { const m = testo(s).match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${m[3]}/${m[2]}/${m[1]}` : testo(s); };
function normalizza(s) { return testo(s).toLocaleLowerCase('it-IT').normalize('NFD').replace(/[̀-ͯ]/g, ''); }

async function carica(nome, leggi, forza) {
    if (!forza && cache.has(nome)) return cache.get(nome);
    const gen = generazione;
    const dati = await leggi(nome);
    const voci = Object.entries(dati || {}).filter(([, v]) => v && typeof v === 'object' && !Array.isArray(v)).map(([chiave, v]) => ({ chiave, v }));
    const valore = { voci, quando: new Date() };
    if (gen === generazione) cache.set(nome, valore);
    return valore;
}

// Struttura comune: ricerca facoltativa, stato, elenco, pulsante per ricaricare.
function monta(container, { nome, leggi, autenticato, testata = null, alRicarica, ricerca, cerca, ordina, voce, limite = 60, nomeVoci }) {
    container.replaceChildren();
    const testa = nodo('div', '', 'consulta-testa');
    let campo = null;
    if (ricerca) {
        campo = document.createElement('input');
        campo.type = 'search'; campo.className = 'ricerca'; campo.placeholder = ricerca;
        campo.setAttribute('aria-label', ricerca); campo.autocomplete = 'off';
        testa.append(campo);
    }
    if (testata) testa.append(testata);
    const stato = nodo('p', '', 'consulta-stato');
    const lista = nodo('div', '', 'consulta-lista');
    const ricarica = nodo('button', 'Ricarica elenco', 'btn-testo'); ricarica.type = 'button';
    container.append(testa, stato, lista, ricarica);
    let dati = null, seq = 0;

    function disegna() {
        lista.replaceChildren();
        if (!dati) return;
        const q = campo ? normalizza(campo.value) : '';
        const trovati = dati.voci.filter(x => !q || cerca(x.v, x.chiave).some(s => normalizza(s).includes(q))).sort(ordina);
        for (const x of trovati.slice(0, limite)) lista.append(voce(x.v, x.chiave));
        const ora = dati.quando.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
        if (!dati.voci.length) { stato.textContent = ''; lista.append(nodo('p', `Nessun ${nomeVoci} nell’archivio.`, 'vuoto')); return; }
        if (!trovati.length) { stato.textContent = `Nessun risultato su ${dati.voci.length} ${nomeVoci} · aggiornato alle ${ora}`; return; }
        stato.textContent = (trovati.length > limite ? `Primi ${limite} di ${trovati.length}` : `${trovati.length} di ${dati.voci.length}`) + ` ${nomeVoci} · aggiornato alle ${ora}`;
    }
    async function avvia(forza) {
        const mio = ++seq;
        lista.replaceChildren(); stato.textContent = 'Caricamento…'; ricarica.hidden = true;
        try {
            if (!autenticato()) throw Object.assign(new Error('Sessione terminata.'), { code: 'SESSIONE' });
            const risultato = await carica(nome, leggi, forza);
            if (mio !== seq || !container.isConnected) return;
            dati = risultato; ricarica.hidden = false; disegna();
        } catch (errore) {
            if (mio !== seq || !container.isConnected) return;
            dati = null; stato.textContent = '';
            if (errore?.code === 'PERMESSI') lista.append(avviso('Accesso non ancora abilitato',
                'Questo archivio sarà visibile dopo la pubblicazione delle nuove regole Firebase del gestionale. Nessun dato è stato scaricato.'));
            else lista.append(avviso('Impossibile caricare l’archivio', errore?.message || 'Controlla la connessione e riprova.'));
            ricarica.textContent = 'Riprova'; ricarica.hidden = false;
        }
    }
    campo?.addEventListener('input', disegna);
    ricarica.addEventListener('click', () => { ricarica.textContent = 'Ricarica elenco'; avvia(true); alRicarica?.(); });
    avvia(false);
    return { ricarica: () => avvia(true) };
}

// ---------- Clienti (rubrica ridotta) ----------
// CRUSCOTTO_NUOVI_CLIENTI_V1: contatore sopra l'elenco. `nuovi` restituisce { oggi, mese, mancanti }: testi già pronti, null = dato non disponibile.
function contatoreNuovi(nuovi, autenticato) {
    const box = nodo('p', 'Nuovi clienti: …', 'nuovi-clienti'); box.setAttribute('role', 'status');
    let seq = 0, quando = 0;
    async function aggiorna(forza) {
        if (!autenticato() || (!forza && Date.now() - quando < 60000)) return;
        const mio = ++seq; quando = Date.now();
        try {
            const n = await nuovi();
            if (mio !== seq || !box.isConnected) return;
            if (n.oggi === null && n.mese === null) { box.textContent = 'Nuovi clienti: dato non ancora disponibile'; return; }
            const numero = v => nodo('strong', v ?? 'non ancora disponibile');
            box.replaceChildren('Nuovi clienti: oggi ', numero(n.oggi), ' · questo mese ', numero(n.mese));
            if (n.mancanti) box.append(nodo('span', n.mancanti === 1 ? 'Manca il dato della cassa per 1 vendita del mese.' : `Manca il dato della cassa per ${n.mancanti} vendite del mese.`, 'nuovi-nota'));
        } catch {
            if (mio === seq && box.isConnected) { quando = 0; box.textContent = 'Nuovi clienti: impossibile leggere il dato'; }
        }
    }
    return { box, aggiorna };
}
export function montaClienti(container, { leggi, autenticato, nuovi }) {
    const contatore = contatoreNuovi(nuovi, autenticato);
    const elenco = monta(container, {
        testata: contatore.box, alRicarica: () => contatore.aggiorna(true),
        nome: 'rubrica_cruscotto', leggi, autenticato, nomeVoci: 'clienti',
        ricerca: 'Nome, telefono o tessera',
        cerca: (c, k) => [c.nome, c.telefono, c.scheda ?? k],
        ordina: (a, b) => testo(a.v.nome).localeCompare(testo(b.v.nome), 'it', { sensitivity: 'base' }),
        voce: (c, k) => {
            const box = nodo('div', '', 'scheda-voce');
            const iniziali = testo(c.nome).split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join('') || '?';
            const avatar = nodo('span', iniziali, 'mini-avatar'); avatar.setAttribute('aria-hidden', 'true');
            const info = nodo('div', '', 'scheda-info');
            info.append(nodo('strong', testo(c.nome) || 'Cliente senza nome'));
            const dettagli = [`Tessera ${testo(c.scheda ?? k)}`];
            if (testo(c.ultima_operazione)) dettagli.push(`ultima ${dataIt(c.ultima_operazione)}`);
            info.append(nodo('span', dettagli.join(' · ')));
            const tel = testo(c.telefono);
            if (tel) {
                const link = nodo('a', tel, 'telefono');
                const cifre = tel.replace(/[^\d+]/g, '');
                if (cifre) link.href = 'tel:' + cifre;
                info.append(link);
            }
            const punti = numero(c.punti);
            const destra = nodo('div', '', 'scheda-destra');
            destra.append(nodo('strong', punti === null ? '—' : punti.toLocaleString('it-IT', { maximumFractionDigits: 2 })), nodo('span', 'punti'));
            box.append(avatar, info, destra);
            return box;
        }
    });
    contatore.aggiorna(true);
    return { ...elenco, aggiornaNuovi: () => contatore.aggiorna(false) };
}

// ---------- Magazzino ----------
export function montaMagazzino(container, { leggi, autenticato }) {
    return monta(container, {
        nome: 'magazzino', leggi, autenticato, nomeVoci: 'articoli',
        ricerca: 'Descrizione, codice, marca o barcode',
        cerca: (p, k) => [p.descrizione, p.codice ?? k, p.brand, p.barcode, p.categoria],
        ordina: (a, b) => testo(a.v.descrizione).localeCompare(testo(b.v.descrizione), 'it', { numeric: true, sensitivity: 'base' }),
        voce: (p, k) => {
            const box = nodo('div', '', 'scheda-voce');
            const info = nodo('div', '', 'scheda-info');
            info.append(nodo('strong', testo(p.descrizione) || testo(p.codice ?? k)));
            const dettagli = [testo(p.codice ?? k), testo(p.brand), testo(p.categoria)].filter(Boolean);
            info.append(nodo('span', dettagli.join(' · ')));
            const prezzo = numero(p.prezzo), promo = numero(p.prezzo_promo);
            if (prezzo !== null) {
                const riga = nodo('span', euro(prezzo), 'prezzo');
                if (promo !== null && promo > 0 && promo < prezzo) riga.textContent = `${euro(promo)} in promo (listino ${euro(prezzo)})`;
                info.append(riga);
            }
            const destra = nodo('div', '', 'scheda-destra');
            const giacenza = numero(p.giacenza), minima = numero(p.scorta_minima);
            if (p.is_virtuale || p.is_kit) destra.append(nodo('strong', 'Kit'), nodo('span', 'composto'));
            else {
                const valore = nodo('strong', giacenza === null ? '—' : giacenza.toLocaleString('it-IT', { maximumFractionDigits: 2 }));
                if (giacenza !== null && giacenza <= (minima ?? 0)) valore.className = 'negativo';
                else if (giacenza !== null && minima !== null && giacenza <= minima * 1.5) valore.className = 'attenzione';
                destra.append(valore, nodo('span', 'in giacenza'));
            }
            box.append(info, destra);
            return box;
        }
    });
}

// ---------- Chiusure Z ----------
function dataOrdinabile(c, k) {
    const s = testo(c.data_chiusura ?? c.data ?? k);
    const it = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (it) return `${it[3]}-${it[2].padStart(2, '0')}-${it[1].padStart(2, '0')}`;
    return s;
}
export function montaChiusure(container, { leggi, autenticato }) {
    return monta(container, {
        nome: 'chiusure', leggi, autenticato, nomeVoci: 'chiusure', limite: 90,
        ordina: (a, b) => dataOrdinabile(b.v, b.chiave).localeCompare(dataOrdinabile(a.v, a.chiave)),
        voce: (c, k) => {
            const box = nodo('div', '', 'vendita');
            const testa = document.createElement('button'); testa.type = 'button'; testa.setAttribute('aria-expanded', 'false');
            const info = nodo('span', '', 'vendita-info');
            const titolo = nodo('span', dataIt(c.data_chiusura ?? c.data ?? k), 'vendita-titolo');
            if (c.retroattiva) titolo.append(nodo('span', 'Retroattiva', 'etichetta-tipo'));
            info.append(titolo, nodo('span', testo(c.operatore) ? `Operatore ${testo(c.operatore)}` : '', 'vendita-sotto'));
            const incasso = (numero(c.contanti) ?? 0) + (numero(c.pos) ?? 0);
            const destra = nodo('span', '', 'vendita-importo');
            destra.append(nodo('span', euro(incasso)));
            const differenza = numero(c.differenza);
            if (differenza !== null && Math.abs(differenza) >= 0.01) titolo.append(nodo('span', 'Differenza ' + euro(differenza), 'etichetta-tipo reso'));
            testa.append(info, destra);
            const corpo = nodo('div', '', 'vendita-dettaglio'); corpo.hidden = true;
            const voci = [['Lordo', 'lordo'], ['Sconti', 'sconti', -1], ['Sconti clienti', 'scontiClienti', -1], ['Resi', 'resi', -1], ['Contanti', 'contanti'], ['POS', 'pos'], ['Voucher', 'voucher'],
                ['Entrate extra', 'entrate'], ['Uscite di cassa', 'uscite', -1], ['Fondo iniziale', 'fondoPrecedente'], ['Cassetto teorico', 'cassettoTeorico'],
                ['Contanti contati', 'reale'], ['Fondo per il giorno dopo', 'fondoCassa'], ['Contanti da versare', 'contantiDaVersare'], ['Gift card emesse', 'giftCardEmesse']];
            testa.addEventListener('click', () => {
                const aperto = testa.getAttribute('aria-expanded') !== 'true';
                testa.setAttribute('aria-expanded', String(aperto)); corpo.hidden = !aperto;
                if (!aperto || corpo.children.length) return;
                for (const [etichetta, campo, segno] of voci) {
                    const v = numero(c[campo]);
                    if (v === null) continue;
                    corpo.append(riga(etichetta, (segno === -1 && v > 0 ? '− ' : '') + euro(v)));
                }
                if (differenza !== null) corpo.append(riga('Differenza', euro(differenza), Math.abs(differenza) < 0.01 ? 'positivo' : 'negativo'));
                if (testo(c.motivazioneDifferenza)) corpo.append(riga('Motivo differenza', nodo('span', testo(c.motivazioneDifferenza), 'motivo')));
                if (!corpo.children.length) corpo.append(nodo('p', 'Nessun dettaglio numerico in questa chiusura.', 'vuoto'));
            });
            box.append(testa, corpo);
            return box;
        },
        cerca: () => []
    });
}
