// CRUSCOTTO_USCITE_V1 — richiesta di uscita di cassa: il cruscotto la crea, la cassa la registra.
// Caricato solo su richiesta. I testi ricevuti passano sempre da textContent.
const euro = v => Number(v).toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });
const STATI = { IN_ATTESA: ['In attesa', ''], REGISTRATA: ['Registrata', 'positivo'], RIFIUTATA: ['Rifiutata', 'negativo'] };

function nodo(tag, contenuto, classe) {
    const n = document.createElement(tag); n.textContent = contenuto ?? '';
    if (classe) n.className = classe;
    return n;
}
function dataLocale(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const dataIt = s => { const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${m[3]}/${m[2]}/${m[1]}` : String(s ?? ''); };

export function nuovoId() {
    const casuale = new Uint8Array(9); crypto.getRandomValues(casuale);
    const b64 = btoa(String.fromCharCode(...casuale)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return 'U' + Date.now().toString(36) + b64;
}

// "35", "35,5", "35,50", "1.234,50" → 35.5 ecc.; null se non valido o con più di due decimali.
export function leggiImporto(valore) {
    let s = String(valore ?? '').trim().replace(/\s|€/g, '');
    if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, '');
    s = s.replace(',', '.');
    if (!/^\d{1,4}(\.\d{1,2})?$/.test(s)) return null;
    const centesimi = Math.round(Number(s) * 100);
    return centesimi > 0 && centesimi <= 500000 ? centesimi / 100 : null;
}

// Stesso id finché l'esito non è certo, anche se il modulo viene chiuso e riaperto: mai due richieste per un solo invio.
let idCorrente = null;

// Invia e, se l'esito è incerto, rilegge: 'inviata', 'precedente' (era già arrivata una versione diversa) o errore.
export async function inviaVerificando({ crea, leggi }, richiesta) {
    try { await crea(richiesta); return 'inviata'; }
    catch (err) {
        let esistenti;
        try { esistenti = await leggi('richieste_uscite'); }
        catch {
            if (err?.code === 'PERMESSI') throw err;
            throw Object.assign(new Error('Connessione interrotta: non so se la richiesta è arrivata. Controlla l’elenco prima di riprovare.'), { code: 'INCERTO' });
        }
        const r = esistenti?.[richiesta.id];
        if (!r) throw err;
        return Number(r.importo) === richiesta.importo && r.descrizione === richiesta.descrizione && r.data === richiesta.data ? 'inviata' : 'precedente';
    }
}

export function montaUscita(container, { crea, leggi, autenticato }) {
    container.replaceChildren();
    const oggi = new Date(), minimo = new Date(oggi); minimo.setDate(minimo.getDate() - 30);

    const spiega = nodo('p', 'La richiesta arriva alla cassa, che la registra come spesa: solo allora entra nel Registro, nel cassetto e nella chiusura Z.', 'nota-modulo');
    const form = document.createElement('form'); form.className = 'modulo'; form.noValidate = true;
    const campo = (etichetta, input) => { const l = nodo('label', '', 'campo'); l.append(nodo('span', etichetta), input); return l; };
    const importo = document.createElement('input');
    Object.assign(importo, { type: 'text', inputMode: 'decimal', autocomplete: 'off', placeholder: '0,00', required: true }); importo.id = 'uscita-importo';
    const descrizione = document.createElement('input');
    Object.assign(descrizione, { type: 'text', maxLength: 80, autocomplete: 'off', placeholder: 'Es. Corriere, pulizie', required: true }); descrizione.id = 'uscita-descrizione';
    const data = document.createElement('input');
    Object.assign(data, { type: 'date', value: dataLocale(oggi), max: dataLocale(oggi), min: dataLocale(minimo), required: true }); data.id = 'uscita-data';
    const errore = nodo('p', '', 'errore-modulo'); errore.setAttribute('role', 'alert');
    const invia = nodo('button', 'Continua', 'btn-primario'); invia.type = 'submit';
    form.append(campo('Importo (€)', importo), campo('Descrizione', descrizione), campo('Data', data), errore, invia);

    const conferma = nodo('div', '', 'conferma-uscita'); conferma.hidden = true;
    const riepilogo = nodo('p', '');
    const si = nodo('button', 'Invia richiesta', 'btn-primario'); si.type = 'button';
    const no = nodo('button', 'Modifica', 'btn-testo'); no.type = 'button';
    conferma.append(riepilogo, si, no);

    const titoloLista = nodo('h3', 'Richieste inviate', 'titolo-sezione');
    const lista = nodo('div', '', 'consulta-lista');
    container.append(spiega, form, conferma, titoloLista, lista);

    let proposta = null, invio = false;
    idCorrente ??= nuovoId();

    function valida() {
        const valore = leggiImporto(importo.value), testo = descrizione.value.trim(), giorno = data.value;
        if (valore === null) return 'Inserisci un importo tra 0,01 e 5.000 €, al massimo due decimali.';
        if (testo.length < 3) return 'Scrivi una descrizione di almeno 3 caratteri.';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(giorno) || giorno > data.max || giorno < data.min) return 'Scegli una data degli ultimi 30 giorni, non futura.';
        return { importo: valore, descrizione: testo, data: giorno };
    }
    form.addEventListener('submit', e => {
        e.preventDefault();
        const esito = valida();
        if (typeof esito === 'string') { errore.textContent = esito; return; }
        errore.textContent = ''; proposta = esito;
        riepilogo.textContent = `Uscita di ${euro(esito.importo)} del ${dataIt(esito.data)}: «${esito.descrizione}». La cassa la registrerà nel Registro di cassa.`;
        form.hidden = true; conferma.hidden = false; si.focus();
    });
    no.addEventListener('click', () => { conferma.hidden = true; form.hidden = false; });
    si.addEventListener('click', async () => {
        if (invio || !proposta) return;
        invio = true; si.disabled = no.disabled = true; si.textContent = 'Invio…';
        try {
            if (!autenticato()) throw new Error('Sessione terminata. Accedi di nuovo.');
            const esito = await inviaVerificando({ crea, leggi }, { id: idCorrente, ...proposta });
            idCorrente = nuovoId();
            if (esito === 'precedente') {
                conferma.hidden = true; form.hidden = false; carica();
                errore.textContent = 'La richiesta precedente era già arrivata: la trovi nell’elenco qui sotto. Questa non è stata inviata; inviala solo se serve un’altra uscita.';
                return;
            }
            proposta = null;
            importo.value = ''; descrizione.value = ''; data.value = dataLocale(new Date());
            conferma.hidden = true; form.hidden = false;
            errore.textContent = '';
            container.querySelector('.esito-uscita')?.remove();
            const ok = nodo('p', 'Richiesta inviata. Comparirà come registrata quando la cassa l’avrà presa in carico.', 'esito-uscita');
            form.before(ok);
            carica();
        } catch (err) {
            conferma.hidden = true; form.hidden = false;
            if (err?.code === 'INCERTO') carica();
            errore.textContent = err?.code === 'PERMESSI'
                ? 'Invio non ancora abilitato: servono le nuove regole Firebase del gestionale.'
                : (err?.message || 'Invio non riuscito. Riprova.');
        } finally { invio = false; si.disabled = no.disabled = false; si.textContent = 'Invia richiesta'; }
    });

    let seq = 0;
    async function carica() {
        const mio = ++seq;
        lista.replaceChildren(nodo('p', 'Caricamento…', 'consulta-stato'));
        try {
            const dati = await leggi('richieste_uscite');
            if (mio !== seq || !container.isConnected) return;
            const voci = Object.values(dati || {}).filter(r => r && typeof r === 'object')
                .sort((a, b) => (Number(b.creata_il) || 0) - (Number(a.creata_il) || 0)).slice(0, 30);
            lista.replaceChildren();
            if (!voci.length) { lista.append(nodo('p', 'Nessuna richiesta inviata.', 'vuoto')); return; }
            for (const r of voci) {
                const box = nodo('div', '', 'scheda-voce');
                const info = nodo('div', '', 'scheda-info');
                info.append(nodo('strong', String(r.descrizione ?? '')));
                const quando = Number(r.creata_il) ? new Date(Number(r.creata_il)).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
                info.append(nodo('span', `Uscita del ${dataIt(r.data)}` + (quando ? ` · inviata ${quando}` : '')));
                if (r.stato === 'RIFIUTATA' && r.motivo) info.append(nodo('span', 'Motivo: ' + String(r.motivo), 'motivo-rifiuto'));
                const [etichetta, classe] = STATI[r.stato] || ['Sconosciuto', ''];
                const destra = nodo('div', '', 'scheda-destra');
                destra.append(nodo('strong', Number.isFinite(Number(r.importo)) ? euro(r.importo) : '—'), nodo('span', etichetta, classe));
                box.append(info, destra);
                lista.append(box);
            }
        } catch (err) {
            if (mio !== seq || !container.isConnected) return;
            lista.replaceChildren(nodo('p', err?.code === 'PERMESSI'
                ? 'Elenco non ancora disponibile: servono le nuove regole Firebase del gestionale.'
                : 'Impossibile caricare le richieste. ' + (err?.message || ''), 'vuoto'));
        }
    }
    carica();
}
