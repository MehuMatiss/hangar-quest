# Valodu faili

Visi spēlētājam redzamie teksti (saskarne, karte, uzvednes, ziņas, kvesti, telpu nosaukumi uz grīdas)
ir šajā mapē, pa vienam failam katrai valodai. Visos failos ir **tās pašas atslēgas**.
`npm test` (tests/i18n.test.js) pārbauda, vai atslēgas un vietturi `{nosaukums}` visās valodās sakrīt.

## Jauna valoda

1. Nokopē `en.json` par, piemēram, `de.json` un pārtulko vērtības. Atslēgas nemaini.
   `meta.name` ir nosaukums izvēlnē (piem., „Deutsch”), `meta.htmlLang` ir HTML valodas kods (`de`).
2. Pievieno kodu `index.json` sarakstam `languages`.
3. Palaid `npm test`.

Ja kādas atslēgas trūkst, spēle parāda noklusējuma valodas (`index.json` → `default`) tekstu
un konsolē izdrukā brīdinājumu.

## Atslēgu shēma

| Prefikss | Kas |
|---|---|
| `meta.*` | valodas nosaukums un HTML kods |
| `ui.*` | ievads, palīdzība, pogas, iestatījumi, statusa josla |
| `state.*` | kustības stāvoklis statusa joslā (`idle`, `walk`, `run`, `jump`, `fall`, `crouch`, `crouchWalk`) |
| `map.*` | karte |
| `interact.*` | vispārīgas uzvednes |
| `msg.*` | īsās ziņas ekrāna augšā |
| `quest.<kvests>.title` | kvesta nosaukums |
| `quest.<kvests>.<solis>.text` | soļa apraksts kvestu sarakstā |
| `quest.<kvests>.<solis>.prompt` | uzvedne pie mērķa |
| `quest.<kvests>.<solis>.done` | ziņa pēc soļa (nav obligāta) |
| `quest.<kvests>.complete` | ziņa pēc kvesta |
| `world.room.<līmenis>.<telpa>` | telpas nosaukums uz grīdas |
| `world.marking.*`, `world.board.*` | grīdas un dēļa uzraksti |
| `dialog.<runātājs>.<rinda>` | dialogu rindas (rezervēts; pašlaik spēlē dialogu nav) |

## Jauns kvests

Plānojuma datos kvestam ir tikai `id`, soļu `id`, darbības un mērķi, bez teksta. Tekstus pievieno
visos valodu failos pēc shēmas `quest.<kvests>.<solis>.*`. `src/game/main.js` tos atrod pēc id,
tāpēc kods nav jāmaina. `tests/i18n.test.js` pārbauda, vai katram solim visās valodās ir `text` un `prompt`.

F2 plānojuma pārbaudes atskaite ir izstrādātāja rīks un paliek latviski.
