# Postkort fra Toronto

Martin Gerlachs portfolio fra et semester på Toronto Metropolitan University i 2027. Ugebogen samler rejsebreve og designprojekter. Under Projekter kan man se de enkelte opgaver, processen og mit bidrag.

## Kør demoen

Brug Node.js 22.12 eller nyere og npm. Kør følgende fra repoets rod.

```sh
npm ci
npm run preview:demo
```

Åbn [demoen på localhost](http://127.0.0.1:4174/). De syv sider bruger fiktive indlæg og lokale billeder. Demoen kan køre uden Google Drive, Supabase eller en konto. Stop serveren med Ctrl+C.

## Projektets filer

| Mappe | Indhold |
|---|---|
| [src](src/) | Sideskabeloner, CSS, navigation og opdatering af ugebogen |
| [scripts](scripts/) | Lokal visning, build og værktøjer til redaktionelt arbejde |
| [supabase](supabase/) | Konfiguration til lokal udvikling og migrationer for databaseskemaet |
| [tests](tests/) | Automatiske tests af visning, data, navigation og ugeovergange |

Se [fotokreditering](src/assets/photos/credits.txt) og [licenser til skrifttyper](src/assets/fonts/).

## Test og build

- `npm test` bruger en midlertidig database og testdata.
- `npm run build:demo` skriver en lokal udgave af demoen til `.private/demo/`.
- `npm run dev` viser den godkendte udgave på [localhost](http://127.0.0.1:4173/). `npm run build` genererer den i `dist/`. Begge kræver projektets Supabase-konfiguration.
- `npm run test:browser` bruger Chrome og Playwright. Kør det efter et build af den godkendte udgave.

## Data og adgang

Den godkendte udgave læser `TMU_SUPABASE_URL` og `TMU_PUBLISHABLE_KEY` fra miljøet eller en lokal `.private/cloud.env`. Kun en publicerbar klientnøgle må bruges i browseren. Den indgår i det genererede site.

Forsiden viser de to nyeste godkendte indlæg. Knapteksten følger det øverste indlæg. Uden indlæg fører knappen til siden om opholdet. Billeder fra Google Drive vælges manuelt. Kladder, mappeoversigter, originaler, lokale miljøfiler og databaseudtræk skal blive uden for Git.
