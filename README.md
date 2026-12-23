# La mia pesca

App per iPhone fatta di soli file statici: nessun server, nessun account. I dati stanno nel telefono (IndexedDB).

## Metterla sull'iPhone
1. L'app si apre da https://romagnolilorenzo8-jpg.github.io/la-mia-pesca/ (GitHub Pages). Online c'è solo l'app vuota, mai i tuoi dati.
2. Apri il link con Safari, tocca Condividi, poi "Aggiungi alla schermata Home".
3. Apri l'app dall'icona una volta con la rete: da lì in poi funziona anche senza campo.

Usa sempre l'icona nella Home: Safari e l'app installata tengono dati separati.

## Quando avrai il server a casa
1. Nell'app: Dati e backup, "Salva un backup".
2. Copia questa cartella sul server (nginx, Caddy, un NAS) e servila in https, che serve per l'uso senza rete.
3. Installa l'app dal nuovo indirizzo e tocca "Carica un backup".

Così i dati restano comunque nel telefono. Per tenerli sul server vanno riscritte le funzioni di `js/db.js` e aggiunto un piccolo servizio lato server: tutto il resto dell'app passa da lì.

## File
- `js/db.js` archivio, `js/app.js` schermate e moduli, `js/art.js` disegni, `css/app.css` grafica
- `sw.js` uso senza rete: a ogni modifica cambia il numero in `V`

Caratteri: Barlow (SIL Open Font License, vedi `fonts/LICENSE`).
