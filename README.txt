STVR PLAYER – prototyp 0.1

ČO JE V BALÍKU
- index.html – stránka prehrávača
- style.css – vzhľad
- app.js – ovládanie a prehrávanie HLS
- hls.js sa načítava z CDN ako záložná možnosť

DÔLEŽITÉ
Toto je prvý technický prototyp, nie hotová aplikácia na automatické prehliadanie archívu STVR.
Zatiaľ potrebuje priamu adresu HLS streamu končiacu typicky na .m3u8. Samotný odkaz na
stránku relácie STVR nie je priamy stream.

RÝCHLY TEST NA POČÍTAČI
1. Nahraj obsah priečinka na statický hosting (napr. GitHub Pages).
2. Otvor stránku v prehliadači.
3. Do poľa vlož priamu HLS adresu a stlač Prehrať.

AKO ZÍSKAŤ TESTOVACIU ADRESU ZO STVR
Vo Windows CMD použi (príklad pre známu reláciu):
D:\\ytdlp\\yt-dlp.exe -g -f 2695 "https://www.stvr.sk/televizia/archiv/24313/633394"

Príkaz vypíše jednu alebo viac URL. Skús adresu playlistu .m3u8, ak ju yt-dlp vypíše.
Takéto adresy môžu byť časovo obmedzené a nemusia fungovať v inom prehliadači pre CORS.

TEST NA LG NANO813NA
- Najprv publikuj stránku na HTTPS hostingu.
- Otvor ju v internetovom prehliadači televízora.
- Otestuj priamy HLS odkaz.
- Ak TV nepodporí HLS alebo STVR blokuje prehrávanie z cudzej domény, ďalším krokom
  bude malý serverový/proxy komponent. Nepoužívaj Google Sites ako hosting zdrojových
  súborov; vhodnejší je GitHub Pages alebo Cloudflare Pages.

Bezpečnosť: vkladaj iba dôveryhodné streamové adresy. Stránka ich posiela priamo
prehliadaču; nič neukladá na server.
