/**
 * Changelog for users ("What's new" under Account): new features and fixes in plain words, newest day first.
 * Written together with CHANGELOG.md; developer-only changes (refactors, tests, docs, CI) are left out.
 */
export interface ChangelogItem {
  kind: 'new' | 'fix';
  de: string;
  en: string;
}

export interface ChangelogDay {
  /** YYYY-MM-DD */
  date: string;
  items: ChangelogItem[];
}

export const CHANGELOG: ChangelogDay[] = [
  {
    date: '2027-01-02',
    items: [
      {
        kind: 'fix',
        de: 'Raids auf dem Handy: Die Seite läuft rechts nicht mehr über, alle vier Tabs passen in die Breite.',
        en: 'Raids on mobile: the page no longer runs over the right edge, all four tabs fit the width.',
      },
      {
        kind: 'fix',
        de: 'Raid-Abrechnung: Ein eingefügter Kampfbericht zählt bei einem Halten nicht mehr automatisch auch als Halten. Der Hub erkennt an den Teilnehmern, ob es ein Angriff oder ein Halten war, und du kannst es selbst wählen. Mitglieder werden dabei auch über ihren Ingame-Namen gefunden. Ersetzt du einen Kampf, verschwinden Gäste, die nur darin vorkamen.',
        en: 'Raid settlement: a battle report pasted into a hold no longer counts as a hold automatically. The hub tells by the participants whether it was an attack or a hold, and you can choose it yourself. Members are now also found by their in-game name. When you replace a battle, guests who were only in it are removed.',
      },
    ],
  },
  {
    date: '2027-01-01',
    items: [
      {
        kind: 'new',
        de: 'Marktplatz: Neue Karte „Börse im Spiel“ mit dem Durchschnitt der letzten 7 Tage, der Abweichung des aktuellen Kurses davon und der Menge, die Spieler gerade anbieten. Im Kursverlauf füllen die Tageskurse des Spiels die Tage, an denen niemand synchronisiert hat (aus dem Seitenquelltext, Strg+U).',
        en: 'Marketplace: new card "Exchange in the game" with the average of the last 7 days, how far the current rate is from it, and the amount players offer right now. In the rate history, the daily rates of the game fill the days nobody synced (from the page source, Ctrl+U).',
      },
      {
        kind: 'fix',
        de: 'Marktplatz: Die umgebaute Seite des Spiels wird wieder gelesen, mit Marktkurs und Handelsverlauf; Verkäufe an die Bank sind markiert. Den genauen Kurs gibt es nur noch über den Seitenquelltext (Strg+U), beim normalen Kopieren kommt er gerundet an. Angebote anderer Spieler zeigt das Spiel nicht mehr. Auch der Flottenwert- und der AKS-Beuterechner übernehmen den Kurs wieder.',
        en: 'Marketplace: the reworked page of the game is read again, with the market rate and the trade history; sales to the bank are marked. The exact rate now only comes from the page source (Ctrl+U), copying as usual gives it rounded. The game no longer shows offers of other players. The fleet value and ACS loot calculators take the rate again as well.',
      },
    ],
  },
  {
    date: '2026-12-31',
    items: [
      {
        kind: 'fix',
        de: 'Galaxie in der Ansicht „Sonnensystem“ kopieren: Klappt jetzt auch, wenn eine Piratenbasis im System liegt.',
        en: 'Copying the galaxy in the solar system view now also works when there is a pirate base in the system.',
      },
    ],
  },
  {
    date: '2026-12-28',
    items: [
      {
        kind: 'new',
        de: 'Battle Report Charts und Battle Hall: Neue Kämpfe werden jetzt stündlich statt alle 6 Stunden abgeholt. Das Spiel selbst zeigt Kämpfe allerdings erst mit Verzögerung öffentlich an.',
        en: 'Battle report charts and battle hall: new battles are now fetched every hour instead of every 6 hours. The game itself only makes battles public after a delay, though.',
      },
    ],
  },
  {
    date: '2026-12-26',
    items: [
      {
        kind: 'new',
        de: 'Expeditions-Planer: Neue Option „alle Schiffe + Begleitschiff“, die immer ein Begleitschiff mitnimmt. Außerdem kannst du Transporter- und Spio-Funde als wertlos zählen lassen.',
        en: 'Expedition planner: new option "all ships + escort" that always takes an escort ship along. You can also count finds of cargo ships and spy probes as worthless.',
      },
      {
        kind: 'new',
        de: 'Expeditions-Planer: Mit „Flotte aus: alle Schiffe“ siehst du die beste Flotte für Cap und Deck, egal was du besitzt, und was du dafür noch bauen musst. Für ein künftiges Cap einfach bei Platz 1 die Punkte eintragen.',
        en: 'Expedition planner: "Fleet from: all ships" shows the best fleet for the cap and the deck whatever you own, and what you still have to build for it. For a future cap just enter the points at rank 1.',
      },
      {
        kind: 'fix',
        de: 'Expeditions-Planer: Auf dem Handy ragt die Seite nicht mehr über den Bildschirm hinaus, auch die Leiste unten passt wieder.',
        en: 'Expedition planner: on phones the page no longer extends beyond the screen, and the bar at the bottom fits again.',
      },
      {
        kind: 'new',
        de: 'Expeditions-Planer: Unter „Geplant“ kannst du Schiffe eintragen, die du erst noch baust, z. B. Große Transporter. Der Planer zeigt, wie viele davon du wirklich brauchst, was sie kosten, wie viel mehr sie pro Stunde bringen und nach wie vielen Expos sie sich bezahlt machen, auch im Vergleich zu deinem Restdeck.',
        en: 'Expedition planner: under "Planned" you can enter ships you have yet to build, e.g. large cargo ships. The planner shows how many of them you really need, what they cost, how much more they bring per hour and after how many expeditions they pay off, also compared with your remaining deck.',
      },
      {
        kind: 'new',
        de: 'Galaxie: An den Planeten steht jetzt der Aktivitäts-Timer aus dem Spiel, (*) oder z. B. (20 min), so wie er beim Synchronisieren war. Überfahren zeigt, wie lange die Aktivität inzwischen her ist, sofern der Spieler nicht wieder aktiv war. Erscheint, sobald ein System neu synchronisiert wird.',
        en: 'Galaxy: planets now show the activity timer from the game, (*) or e.g. (20 min), as it was at the sync. Hover it to see how long ago the activity is by now, unless the player was active again. Appears once a system is synced again.',
      },
    ],
  },
  {
    date: '2026-12-24',
    items: [
      {
        kind: 'new',
        de: 'Galaxie: Auch die neue Ansicht „Sonnensystem“ des Spiels lässt sich synchronisieren. Zeigt sie nicht alles (z. B. am Handy), bittet der Hub, im Spiel auf „Liste“ umzuschalten.',
        en: 'Galaxy: the new "Solar system" view of the game can be synced as well. If it does not show everything (e.g. on phones), the hub asks you to switch to "List" in the game.',
      },
      {
        kind: 'new',
        de: 'Galaxie als reiner Text: Galaxie und System werden aus der Seite übernommen, wenn der Browser sie mitkopiert hat. Eintippen ist dann nicht mehr nötig.',
        en: 'Galaxy as plain text: galaxy and system are taken from the page if the browser copied them, so there is no need to type them.',
      },
      {
        kind: 'fix',
        de: 'Galaxie als reiner Text: Trümmerfelder mit „Mio“ und „Mrd“, zerstörte Planeten und die Piratenbasis werden richtig gelesen, auch von der englischen Seite und in schmalen Fenstern.',
        en: 'Galaxy as plain text: debris fields with "Mio" and "Mrd", destroyed planets and the pirate base are read correctly, also from the English page and in narrow windows.',
      },
      {
        kind: 'fix',
        de: 'Flotten: Haltende Flotten werden beim Synchronisieren der Übersicht jetzt als haltend erkannt, nicht mehr als Rückflug.',
        en: 'Fleets: fleets holding at a planet are now recognised as holding when the overview is synced, no longer as returning.',
      },
    ],
  },
  {
    date: '2026-12-23',
    items: [
      {
        kind: 'new',
        de: 'Tools-Startseite: neue Karte „Spiel-Demo“. Dort lassen sich das Theme Eclipse, Fluganimationen und die Sonnensystem-Ansicht in einem schnellen Universum ausprobieren.',
        en: 'Tools start page: new card "Game Demo" to try the Eclipse theme, flight animations and the solar system view in a fast universe.',
      },
    ],
  },
  {
    date: '2026-12-22',
    items: [
      {
        kind: 'new',
        de: 'Aktivitätslog: Trümmerfelder (neu, vergrößert, abgebaut, weg) zeigen ihre Zeit jetzt sekundengenau.',
        en: 'Activity log: debris fields (new, grown, reduced, cleared) now show their time to the second.',
      },
      {
        kind: 'new',
        de: 'Flottenwert-Rechner: Spionageberichte lassen sich jetzt einfügen, einzeln oder die ganze Nachrichtenseite. Jedes Ziel wird eine Flotte mit Schiffen und Verteidigung.',
        en: 'Fleet value calculator: spy reports can now be pasted, one or the whole messages page. Each target becomes a fleet with its ships and defense.',
      },
    ],
  },
  {
    date: '2026-12-21',
    items: [
      {
        kind: 'fix',
        de: 'Admin-Bereich: Die Prüfung des Inaktivitäts-Scores bricht nicht mehr mit einem Fehler ab und macht den Hub währenddessen nicht mehr für alle langsam. Sie läuft jetzt im Hintergrund, die Seite zeigt das Ergebnis, sobald es fertig ist.',
        en: 'Admin area: the inactivity score check no longer fails with an error or slows the hub down for everyone while it runs. It now runs in the background, and the page shows the result once it is done.',
      },
      {
        kind: 'fix',
        de: 'pr0game Tools: Die Übersicht lässt sich auf dem Handy nicht mehr nach rechts scrollen, der Planet im Hintergrund endet am Bildschirmrand.',
        en: 'pr0game tools: the overview no longer scrolls sideways on phones, the planet in the background ends at the edge of the screen.',
      },
      {
        kind: 'new',
        de: 'Marktplatz: Der Kursverlauf von Metall und Kristall ist jetzt ein Graph wie ein Aktienchart, mit aktuellem Kurs, Veränderung, Tief und Hoch für 7 Tage bis alles.',
        en: 'Marketplace: the rate history of metal and crystal is now a chart like a stock chart, with the current rate, change, low and high from 7 days to all time.',
      },
      {
        kind: 'fix',
        de: 'Übersicht und Statistik laden deutlich schneller: Die Punkte-Historie wird nur noch neu berechnet, wenn neue Statistiken gesynct wurden.',
        en: 'Overview and statistics load much faster: the points history is only worked out again when new statistics were synced.',
      },
      {
        kind: 'new',
        de: 'Ein Ladebalken oben und der angeklickte Menüpunkt zeigen sofort, dass eine Seite lädt, statt dass erst mal nichts passiert.',
        en: 'A loading bar at the top and the clicked menu item show right away that a page is loading, instead of nothing happening at first.',
      },
      {
        kind: 'fix',
        de: 'Der Hub ist schneller: Seiten wie Aktivität, Übersicht und Statistik laden spürbar zügiger, vor allem nach einer Pause.',
        en: 'The hub is faster: pages like Activity, Overview and Statistics load noticeably quicker, especially after a break.',
      },
      {
        kind: 'new',
        de: 'Admin-Panel: Hub-Admins können einem Nutzer die Vorstellung des neuen Stils noch einmal zeigen.',
        en: 'Admin panel: hub admins can show a user the introduction of the new style again.',
      },
      {
        kind: 'new',
        de: 'Bei der Registrierung wählst du jetzt gleich deinen Stil, „Klassisch“ oder „Neu“. Wer schon dabei ist, bekommt den neuen Stil einmal vorgestellt und kann ihn übernehmen oder beim gewohnten bleiben.',
        en: 'When signing up you now pick your style right away, "Classic" or "New". Existing members get the new style presented once and can take it or keep the familiar one.',
      },
      {
        kind: 'new',
        de: 'Das Recap-Bild zum Teilen übernimmt den neuen Stil, wenn du ihn gewählt hast.',
        en: 'The recap image for sharing takes on the new style if you chose it.',
      },
      {
        kind: 'new',
        de: 'Neuer Stil für den Hub: Unter Konto → Allgemein kannst du „Neu“ wählen, den Look der pr0game-Tools (fast schwarz, leuchtende Akzente, eigene Schriften). „Klassisch“ bleibt Standard; die Wahl gilt auf all deinen Geräten.',
        en: 'New style for the hub: under Account → General you can choose "New", the look of the pr0game tools (near black, glowing accents, own fonts). "Classic" stays the default; the choice applies on all your devices.',
      },
      {
        kind: 'fix',
        de: 'Flottenwert-Rechner: Die Flotten aus der Imperiumsseite wechseln jetzt mit der Sprache, auf Englisch steht nicht mehr „Im Flug“.',
        en: 'Fleet value calculator: the fleets from the empire page now follow the language, English no longer shows "Im Flug".',
      },
      {
        kind: 'new',
        de: 'Der Hub zeigt jetzt das pr0game-Logo: im Browser-Tab, als App-Symbol auf dem Startbildschirm und bei Push-Benachrichtigungen, dort auch klein in der Statusleiste.',
        en: 'The hub now shows the pr0game logo: in the browser tab, as the app icon on the home screen and with push notifications, there also small in the status bar.',
      },
      {
        kind: 'fix',
        de: 'Flugzeitrechner, AKS-Beuterechner und IRak-Rechner haben im Browser-Tab jetzt ein eigenes Symbol (Rakete, Kiste, Fadenkreuz).',
        en: 'Flight calculator, ACS loot calculator and IPM calculator now have their own icon in the browser tab (rocket, box, crosshair).',
      },
      {
        kind: 'new',
        de: 'Tool-Übersicht: Im Browser-Tab steht jetzt das pr0game-Logo.',
        en: 'Tools overview: the browser tab now shows the pr0game logo.',
      },
      {
        kind: 'fix',
        de: 'Tool-Übersicht im neuen Look: Die Seite endet wieder unter der Fußzeile statt in leerem Schwarz weiterzuscrollen, und über der Überschrift steht jetzt das pr0game-Logo.',
        en: 'Tools overview in the new look: the page ends below the footer again instead of scrolling on into empty black, and the pr0game logo now sits above the heading.',
      },
      {
        kind: 'fix',
        de: 'Tool-Übersicht: Im neuen Look ist die Fußzeile mit dem Link zum Quellcode wieder zu sehen.',
        en: 'Tools overview: in the new look the footer with the link to the source code shows again.',
      },
      {
        kind: 'new',
        de: 'Universums-Statistik: Das Bild gibt es jetzt auch im neuen Look mit rot-orange leuchtenden Rahmen und Planetenhorizont. Bei den Einstellungen lässt sich der Stil wählen (Neu oder Klassisch); der geteilte Link behält die Wahl.',
        en: 'Universe statistics: the picture now also comes in the new look with glowing red-orange frames and a planet horizon. Pick the style in the settings (New or Classic); a shared link keeps the choice.',
      },
      {
        kind: 'new',
        de: 'pr0game-Tools im neuen Look: dunkler Weltraum mit rot-orange leuchtenden Akzenten, neuen Schriften und einem glühenden Planetenhorizont auf der Übersicht. Die Battle Report Charts teilen ihr Bild im selben Stil. Der klassische Look lässt sich neben der Sprachwahl wieder einschalten.',
        en: 'pr0game tools in a new look: dark space with glowing red-orange accents, new fonts and a glowing planet horizon on the overview. The battle report charts share their image in the same style. The classic look can be switched back on next to the language switch.',
      },
      {
        kind: 'fix',
        de: 'Tool-Übersicht: Die Kachel „Battle Report Charts“ zeigt wieder „Öffnen →“.',
        en: 'Tools overview: the "Battle Report Charts" card shows "Open →" again.',
      },
      {
        kind: 'fix',
        de: 'Übersicht: Koordinaten bei „Entfernung von“ sortieren die Planeten jetzt gleich nach Entfernung, die nächsten zuerst.',
        en: 'Overview: coordinates in "Distance from" now sort the planets by distance right away, nearest first.',
      },
      {
        kind: 'new',
        de: 'Neues Tool „Universums-Statistik“: Die wöchentliche Statistik eines Universums als Grafik zum Teilen, etwa auf Reddit. Top-Spieler, Allianzen, Flotte, Kämpfe und im Vergleich zur Vorwoche Punktezuwachs, Rangänderungen und neue Spieler. Als PNG herunterladen, kopieren oder teilen.',
        en: 'New tool "Universe statistics": the weekly statistics of a universe as a picture to share, for example on Reddit. Top players, alliances, fleet, battles and, compared with the week before, point gains, rank changes and new players. Download it as a PNG, copy or share it.',
      },
    ],
  },
  {
    date: '2026-12-20',
    items: [
      {
        kind: 'fix',
        de: 'Battle Report Charts: Universen des Test-Systems sind jetzt als solche gekennzeichnet, z. B. „Universum 1 · Test-System“.',
        en: 'Battle Report Charts: universes of the test system are now marked as such, e.g. “Universum 1 · test system”.',
      },
      {
        kind: 'new',
        de: 'Battle Report Charts: Das Bild lässt sich jetzt auch ohne Quellenangabe unten speichern, kopieren oder teilen.',
        en: 'Battle Report Charts: the image can now also be saved, copied or shared without the source line at the bottom.',
      },
      {
        kind: 'fix',
        de: 'Battle Report Charts: Universen heißen jetzt so wie im Spiel, z. B. „Universe 8“ oder die April Uni.',
        en: 'Battle Report Charts: universes are now named as in the game, e.g. “Universe 8” or the April Uni.',
      },
      {
        kind: 'new',
        de: 'Neues Tool: Battle Report Charts. Die größten Kämpfe aus der öffentlichen Battle Hall eines Universums, als Single Charts (ein Spieler gewinnt allein) und Album Charts (AKS), Top 3 als Siegertreppchen, Top 5 und Top 10 als Liste, für alle Zeiten oder die letzten 7 oder 30 Tage. Jeder Platz zeigt seinen Kampfbericht ohne Koordinaten und Forschungen, und die Charts lassen sich als Bild speichern, kopieren oder teilen.',
        en: 'New tool: Battle Report Charts. The biggest battles of a universe’s public battle hall, as single charts (one player wins alone) and album charts (ACS), top 3 on a podium, top 5 and top 10 as a list, for all time or the last 7 or 30 days. Every place shows its battle report without coordinates and research, and the charts can be saved, copied or shared as an image.',
      },
      {
        kind: 'new',
        de: 'Statistik: Neuer Tab „Veränderung“. Er zeigt, wie sich eine Kategorie seit einem früheren Stand verändert hat, z. B. die Units aller Spieler seit dem 13.12. – mit Punkten damals und jetzt, Differenz, Prozent und Auf- oder Abstieg, sortierbar. Auch für Allianzen.',
        en: 'Statistics: new tab “Change”. It shows how a category changed since an earlier update, e.g. the units of all players since December 13, with points then and now, the difference, percent and the move in rank, sortable. Also for alliances.',
      },
    ],
  },
  {
    date: '2026-12-19',
    items: [
      {
        kind: 'fix',
        de: 'Raid-Abrechnung: Weitere Wellen zählen mit, solange jede innerhalb einer Stunde nach dem vorigen Kampf kommt. Das erstattete Recycler-Deut der Helfer wird in Metall und Kristall umgerechnet, statt eine eigene Deut-Lieferung auszulösen.',
        en: 'Raid settlement: further waves count as long as each comes within an hour of the previous fight. The helpers’ refunded recycler deuterium is converted into metal and crystal instead of causing a deuterium delivery of its own.',
      },
      {
        kind: 'fix',
        de: 'Raid-Abrechnung: Das Trümmerfeld zählt jetzt die Trümmer aller Kämpfe zusammen, auch das des Hauptangriffs, wenn noch eine Welle folgte. Eine vorab abgeschossene Spionagesonde zählt nicht mehr als eigener Kampf.',
        en: 'Raid settlement: the debris field now adds up the debris of all fights, including the main attack when another wave followed. An espionage probe shot down beforehand no longer counts as a fight of its own.',
      },
      {
        kind: 'new',
        de: 'Bauliste: Transporte können jetzt auch recyceln. Die Recycler fliegen zum Trümmerfeld eines eigenen Planeten (auch des Startplaneten) und der Schritt wird abgehakt, sobald der Flug synchronisiert ist.',
        en: 'Build order: transports can now recycle. The recyclers fly to the debris field of an own planet (also the departure planet) and the step is checked off once the flight is synced.',
      },
    ],
  },
  {
    date: '2026-12-18',
    items: [
      {
        kind: 'new',
        de: 'Piratenbasis: Raids auf die eigene Piratenbasis haben einen eigenen Tab im Raidplaner mit Beute, Verlusten, zerstörter Verteidigung und Recycling je Mitglied. In die normale Raid-Statistik, die Mitglieder-Übersicht und das Rangabzeichen zählen sie nicht mehr, und Spionageberichte der Basis legen keinen Planeten mehr an.',
        en: 'Pirate base: raids on your own pirate base have their own tab in the raid planner with loot, losses, destroyed defense and recycling per member. They no longer count in the normal raid statistics, the member overview or the rank badge, and spy reports of the base no longer create a planet.',
      },
    ],
  },
  {
    date: '2026-12-17',
    items: [
      {
        kind: 'fix',
        de: 'Ingame-Nachrichten: Eigene gesendete Nachrichten erscheinen nicht mehr doppelt, und Unterhaltungen mit verschiedenen Spielern werden nicht mehr zu einer vermischt.',
        en: 'In-game messages: your own sent messages no longer appear twice, and conversations with different players are no longer mixed into one.',
      },
      {
        kind: 'fix',
        de: 'Englische Texte sagen jetzt überall DSU (deuterium standard units) statt DSE, auch im Expeditionsplaner und im Expeditions-Rechner.',
        en: 'English texts now say DSU (deuterium standard units) instead of DSE everywhere, also in the expedition planner and the expedition calculator.',
      },
      {
        kind: 'new',
        de: 'Neues Tool: der Flottenwertrechner. Er rechnet den Wert von Flotten in DSE zu deinem Marktkurs aus. Kampfbericht einfügen und du siehst jede Flotte vor und nach dem Kampf mit ihren Verlusten; Imperium einfügen ergibt eine Flotte je Planet und Mond plus die Schiffe im Flug. Kopierter Text und Quelltext der Seiten gehen beide; der Quelltext des Marktplatzes liefert den genauen Referenzkurs.',
        en: 'New tool: the fleet value calculator. It works out the value of fleets in DSU at your market rate. Paste a battle report to see every fleet before and after the battle with its losses; paste your empire page for one fleet per planet and moon plus the ships in flight. Copied text and page source both work; the marketplace source gives the exact reference rate.',
      },
    ],
  },
  {
    date: '2026-12-16',
    items: [
      {
        kind: 'fix',
        de: 'Rangabzeichen und Raid-Statistik: Kämpfe, in denen deine Flotte beim Halten den Planeten eines anderen verteidigt, zählen jetzt als Verteidigung. Bisher wurden die Verluste des Angreifers als deine verlorenen Units gezählt und der Kampf als Raid. Dafür muss der Kampfbericht im Hub sein.',
        en: 'Rank badge and raid statistics: fights where your fleet defends someone else’s planet while holding there now count as defence. Until now the attacker’s losses counted as your units lost and the fight as a raid. This needs the battle report in the hub.',
      },
      {
        kind: 'new',
        de: 'Abrechnung: Der Deut der Recycler wird jetzt genau berechnet, wenn die Flottenübersicht synchronisiert wurde, während die Recycler unterwegs waren (Startplanet, Rückflug und genaue Anzahl Recycler). Ohne Übersicht bleibt es bei der Schätzung über die Rückkehr-Nachricht.',
        en: 'Settlement: the recyclers’ deuterium is now worked out exactly when the fleet overview was synced while the recyclers were on their way (start planet, return and the exact number of recyclers). Without the overview it is still estimated from the return message.',
      },
    ],
  },
  {
    date: '2026-12-15',
    items: [
      {
        kind: 'fix',
        de: 'Halten: Steht im Kampfbericht neben dem Planeten auch eine haltende Flotte, wird jetzt der richtige Planet als Ziel erkannt. Damit findet die Abrechnung wieder das Recycling am Ziel und berechnet den Deut der Halte-Flotten.',
        en: 'Holds: when a battle report shows a holding fleet next to the planet, the right planet is now taken as the target. The settlement finds the recycling at the target again and works out the hold fleets’ deuterium.',
      },
      {
        kind: 'fix',
        de: 'Abrechnung beim Halten: Zerstörte Verteidigung zählt jetzt als Verlust des Angegriffenen, reparierte Anlagen kosten nichts.',
        en: 'Hold settlement: destroyed defence now counts as a loss of the attacked member; repaired structures cost nothing.',
      },
      {
        kind: 'fix',
        de: 'Abrechnung: Speichern zwei Mitglieder gleichzeitig ihre Korrekturen (z. B. eingefügte Recycling-Berichte), gehen die des anderen nicht mehr verloren.',
        en: 'Settlement: when two members save their corrections at the same time (e.g. pasted recycling reports), neither loses the other’s.',
      },
    ],
  },
  {
    date: '2026-12-13',
    items: [
      {
        kind: 'fix',
        de: 'Status-Verlauf der Spieler: „n“ und „s“ (schwach/stark) erscheinen nicht mehr. Sie hängen von den Punkten dessen ab, der synchronisiert, und ließen den Verlauf ständig zwischen „n“ und „aktiv“ springen.',
        en: 'Player status history: "n" and "s" (weak/strong) no longer appear. They depend on the points of whoever synced and made the history jump back and forth between "n" and "active".',
      },
    ],
  },
  {
    date: '2026-12-12',
    items: [
      {
        kind: 'fix',
        de: 'Farm-Finder: Planeten, die seit dem Spionagebericht gelöscht wurden, werden nicht mehr angezeigt.',
        en: 'Farm finder: planets deleted since the spy report are no longer listed.',
      },
      {
        kind: 'fix',
        de: 'Abrechnung: Fliegen mehrere Flotten vom selben Planeten, zeigt die Abrechnung keinen viel zu hohen Deuterium-Verbrauch mehr. Vorher konnte eine schnelle Spionagesonde ihre kurze Flugzeit an die großen Schiffe weitergeben.',
        en: 'Settlement: with several fleets from the same planet, the settlement no longer shows far too much deuterium for the flights. Before, a fast probe could pass its short flight time on to the big ships.',
      },
      {
        kind: 'fix',
        de: 'Raid-Planer: Auf dem Handy lassen sich bei der Zielzeit jetzt auch die Sekunden einstellen – dafür gibt es neben Datum und Uhrzeit ein eigenes Sekundenfeld.',
        en: 'Raid planner: on mobile you can now set the seconds of the arrival time – there is a seconds field next to date and time.',
      },
    ],
  },
  {
    date: '2026-12-11',
    items: [
      {
        kind: 'fix',
        de: 'Inaktivität: Wer geraidet wurde und dabei Flotte oder Verteidigung verloren hat, gilt nicht mehr als inaktiv, nur weil seine Gesamtpunkte gesunken sind – zählt jetzt, ob Gebäude, Forschung, Flotte oder Verteidigung gewachsen sind. Der Hinweis „Keine Punkte seit …“ verschwindet, wenn der Spieler danach nachweislich aktiv war (z. B. eine Nachricht geschrieben hat).',
        en: 'Inactivity: a raided player who lost fleet or defense no longer counts as inactive just because their total points dropped – what counts now is whether buildings, research, fleet or defense grew. The "No points since …" note disappears when the player was proven active afterwards (e.g. wrote a message).',
      },
    ],
  },
  {
    date: '2026-12-10',
    items: [
      {
        kind: 'new',
        de: 'Spionage: Bei einem erkannten Fleetsave rechnet „Rückkehr berechnen“ aus, wann die Flotte zurück ist. Du wählst ein vermutetes Ziel (Mond, anderer Planet, TF oder freier Platz im System und den Nachbarsystemen, eigene Koordinaten) und das langsamste Schiff und siehst Ankunft und Rückkehr für jede Geschwindigkeit. Jede Zeile öffnet den Flugzeitrechner mit allem vorausgefüllt.',
        en: 'Espionage: for a detected fleet save, "Work out the return" shows when the fleet is back. Pick an assumed target (moon, another planet, debris field or free position in the system and the neighbouring ones, own coordinates) and the slowest ship and see arrival and return for every speed. Each row opens the flight calculator with everything filled in.',
      },
      {
        kind: 'fix',
        de: 'Expeditionsrechner: Deine eigenen Folgeflüge zählen jetzt zur Abgrasung des Systems. Schnelle Flotten, die allein mehr als 10 Expos am Tag in ein System schicken, bekommen die Chance auf „nichts“ in Ertrag pro Stunde und Optimierer eingerechnet. Neu: „Zielsysteme im Wechsel“, und der Hinweis zeigt, wie die Zahl der Expos zustande kommt.',
        en: 'Expedition calculator: your own repeated flights now count to the depletion of the system. Fast fleets that send more than 10 expeditions a day to one system on their own get the chance of "nothing" in the yield per hour and the optimizer. New: "Target systems in turn", and the note shows how the number of expeditions comes about.',
      },
    ],
  },
  {
    date: '2026-12-08',
    items: [
      {
        kind: 'new',
        de: 'Raid-Planer: Halten lässt sich jetzt auch planen, ohne dass schon ein Angriff kommt. Unter „Neuer Plan“ einfach „Halten“ wählen.',
        en: 'Raid planner: you can now plan a hold even without an attack coming in. Just choose "Hold" under "New plan".',
      },
      {
        kind: 'new',
        de: 'Galaxie-Browser und Kolonisieren: Statt Gesamtpunkten siehst du jetzt Wirtschaft und Flotte getrennt. Forschung und Verteidigung verzerren die Bewertung nicht mehr.',
        en: 'Galaxy browser and colonizing: instead of total points you now see economy and fleet separately. Research and defense no longer distort the rating.',
      },
      {
        kind: 'fix',
        de: 'Nach dem Spiel-Update: Battle Hall erkennt den Sieger auch bei Spielern mit goldenem Namen, und Expeditionen mit neuen Texten werden richtig eingelesen.',
        en: 'After the game update: the Battle Hall recognizes the winner with golden player names, too, and expeditions with new texts are read correctly.',
      },
      {
        kind: 'new',
        de: 'Imperium: Bei Energiemangel siehst du jetzt pro Planet, wie viel Produktion verloren geht und wie viele Solarsatelliten fehlen (nach dem nächsten Sync der Imperiumsseite).',
        en: 'Empire: when energy is short, you now see per planet how much production is lost and how many solar satellites are missing (after the next sync of the empire page).',
      },
      {
        kind: 'new',
        de: 'Raid-Statistik: Angriffe mit einer einzelnen Spionagesonde, die nur ein Trümmerfeld legen, erscheinen nicht mehr in den Berichten und zählen nicht mehr pro Spieler.',
        en: 'Raid statistics: attacks with a single espionage probe that only leave a debris field no longer appear in the reports or count per player.',
      },
      {
        kind: 'fix',
        de: 'Spionageberichte: Hinweise auf fehlende Rohstoffe sagen jetzt dazu, dass gedrosselte Minen sie fälschlich auslösen können.',
        en: 'Spy reports: hints about missing resources now say that mines turned down can trigger them wrongly.',
      },
      {
        kind: 'new',
        de: 'Spionageberichte: „Geraidet“ erkennt jetzt auch Raids durch andere, wenn Rohstoffe fehlen und Verteidigung oder Solarsatelliten verloren gingen.',
        en: 'Spy reports: "Raided" now also spots raids by others, when resources are missing and defense or solar satellites were lost.',
      },
      {
        kind: 'new',
        de: 'Spionageberichte: Hinweise zeigen, was seit dem vorherigen Bericht passiert ist, z. B. „Deuterium verbraucht“ oder „Rohstoffe angekommen“.',
        en: 'Spy reports: hints show what happened since the previous report, e.g. "Deuterium used" or "Resources arrived".',
      },
    ],
  },
  {
    date: '2026-12-05',
    items: [
      {
        kind: 'fix',
        de: 'Bauliste: Stationieren geht jetzt auch ohne Rohstoffe, um nur die Schiffe auf einen anderen Planeten zu verlegen.',
        en: 'Build order: a deployment now works without resources too, to move just the ships to another planet.',
      },
    ],
  },
  {
    date: '2026-12-04',
    items: [
      {
        kind: 'fix',
        de: 'Übersicht, Farm-Finder und Spielerseite laden deutlich schneller: Die Inaktivität aller Spieler wird nach neuen Daten im Voraus berechnet, statt bei jedem Aufruf.',
        en: 'Overview, farm finder and player page load much faster: the inactivity of all players is worked out ahead after new data instead of on every load.',
      },
      {
        kind: 'new',
        de: 'Farm-Finder: Neuer Tab „Meine Farmliste“ mit allen markierten Zielen, unabhängig von den Filtern. Ziele ohne aktuellen Spionagebericht fehlen nicht mehr, sondern stehen darunter, damit du sie neu ausspionieren kannst.',
        en: 'Farm finder: new tab "My farm list" with every marked target, whatever the filters. Targets without a recent spy report no longer go missing; they are listed below so you can spy them again.',
      },
      {
        kind: 'fix',
        de: 'Bash-Limit: Ein Angriff nur mit Spionagesonden (etwa eine Sonde, die ein Trümmerfeld für die Recycler legt) zählt wie im Spiel nicht mehr mit.',
        en: 'Bash limit: an attack with nothing but espionage probes (say one probe that leaves a debris field for the recyclers) no longer counts, like in the game.',
      },
    ],
  },
  {
    date: '2026-12-03',
    items: [
      {
        kind: 'new',
        de: 'Eigene Farmliste: Im Aktionen-Menü eines Planeten oder Mondes setzt du ihn dauerhaft auf deine Farmliste, etwa für Inaktive, die das Spiel noch nicht markiert. Anders als eine Reservierung läuft sie nicht ab und hält die anderen nicht fern. Im Farm-Finder zeigt „Nur meine Farmliste“ nur diese Ziele.',
        en: 'Your own farm list: the actions menu of a planet or moon puts it on your farm list for good, say for inactive players the game does not flag yet. Unlike a claim it does not run out and does not keep the others away. In the farm finder, "Only my farm list" shows just these targets.',
      },
    ],
  },
  {
    date: '2026-12-02',
    items: [
      {
        kind: 'fix',
        de: 'Bauliste auf dem Handy: Auswahlfelder flackern beim Öffnen nicht mehr und reagieren sofort.',
        en: 'Build order on phones: selects no longer flicker when opened and respond right away.',
      },
      {
        kind: 'fix',
        de: 'Bauliste auf dem Handy: Die Auswahl einer Forschung ragt nicht mehr über den rechten Rand hinaus.',
        en: 'Build order on phones: choosing a research no longer reaches past the right edge of the screen.',
      },
    ],
  },
  {
    date: '2026-12-01',
    items: [
      {
        kind: 'fix',
        de: 'Abzeichen-Serie: Ein verpasster Tag beendet die Serie jetzt zuverlässig. Bisher konnte eine am nächsten Tag hochgeladene fremde Spionage den verpassten Tag nachträglich füllen. Bestehende Serien wurden soweit möglich nachträglich korrigiert.',
        en: 'Badge streak: a missed day now reliably ends the streak. Before, foreign espionage synced the next day could fill the missed day afterwards. Existing streaks were corrected as far as possible.',
      },
      {
        kind: 'fix',
        de: 'Rangabzeichen: Meiste zerstörte und verlorene Units nutzen jetzt die Units-Statistik, wenn sie bekannt ist. So zählen auch Mitglieder, die ihre Kampfberichte nicht synchronisieren.',
        en: 'Rank badge: most units destroyed and lost now use the units statistics when known, so members who do not sync their battle reports count too.',
      },
      {
        kind: 'fix',
        de: 'Expeditionen: Sturmtransporter zählen jetzt bei Schiffsfunden. Mit ihnen findet man auch Leichte und Schwere Jäger und Sturmtransporter, und Sturmtransporter können gefunden werden. Das ändert die Werte und Flottenvorschläge im Planer und im Expeditions-Rechner.',
        en: 'Expeditions: storm transporters now count for ship finds. With them you also find light and heavy fighters and storm transporters, and storm transporters can be found. This changes the values and fleet suggestions in the planner and the expedition calculator.',
      },
      {
        kind: 'new',
        de: 'Expeditionen: Der Planer zeigt deine Expos der gewählten Position live mit Restzeit, wie im Imperium. Neu ist auch eine API für den Flottenvorschlag, z. B. für eigene Skripte und Bots.',
        en: 'Expeditions: the planner shows your expeditions of the chosen position live with the time left, like the empire page. New too: an API for the fleet suggestion, e.g. for your own scripts and bots.',
      },
      {
        kind: 'fix',
        de: 'Flotten nur aus Spionagesonden werden nicht mehr vorgeschlagen, das Spiel lässt solche Expos nicht zu. Der Expeditions-Rechner weist darauf hin.',
        en: 'Fleets of spy probes only are no longer suggested, the game does not allow such expeditions. The expedition calculator points it out.',
      },
      {
        kind: 'new',
        de: 'Expeditionen: Im Planer und im Expeditions-Rechner schaltest du per Klick einzelne Schiffe für den Flottenvorschlag ein oder aus, z. B. Große Transporter weglassen oder Recycler zum Auffüllen mitnehmen.',
        en: 'Expeditions: in the planner and the expedition calculator a click turns single ships on or off for the fleet suggestion, e.g. leave out large cargos or take recyclers to fill up.',
      },
      {
        kind: 'new',
        de: 'Expeditionen: Nacht-Expo im Planer und im Expeditions-Rechner. Gib an, wann du aufstehst, und Haltezeit und Geschwindigkeit werden so gewählt, dass die Flotte erst danach zurück ist; langsamer fliegen spart dabei Deuterium.',
        en: 'Expeditions: night expedition in the planner and the expedition calculator. Enter when you get up, and hold time and speed are chosen so that the fleet is back only after that; flying slower saves deuterium.',
      },
      {
        kind: 'fix',
        de: 'Expeditionsflotten nehmen nur noch ein Kampfschiff als Begleitschiff mit und füllen mit Transportern und Leichten Jägern auf, statt deine Schlachtschiffe mitzuschicken. Im Planer wählst du das Begleitschiff selbst oder lässt es automatisch wählen.',
        en: 'Expedition fleets now take only one combat ship as the escort and fill up with transporters and light fighters instead of sending your battleships along. In the planner you choose the escort yourself or let it be chosen.',
      },
      {
        kind: 'fix',
        de: 'Eine kopierte Imperium-Seite wird wieder vollständig erkannt, auch wenn Flotten unterwegs sind (vorher fehlten dann z. B. die Großen Transporter, etwa im Expeditions-Rechner).',
        en: 'A copied empire page is read completely again, also with fleets away (before, e.g. the large cargos were missing then, for instance in the expedition calculator).',
      },
      {
        kind: 'new',
        de: 'Expeditionen: neuer Tab „Planer“. Er schlägt aus deinen Schiffen die Flotte für deine nächsten Expos vor und zeigt, was sie im Schnitt pro Stunde bringt, mit Kämpfen gegen Piraten und Aliens. Er startet vom Mond, zählt zurückfliegende Expos mit, nutzt dein Restdeck und weicht in ein freies System aus, wenn die Allianz im eigenen schon zu viele Expos geflogen ist. Ein Klick öffnet alles im Expeditions-Rechner.',
        en: 'Expeditions: new "Planner" tab. It suggests the fleet for your next expeditions out of your ships and shows what it brings per hour on average, with battles against pirates and aliens. It starts from the moon, counts returning expeditions, uses your remaining deck and moves to a free system when the alliance already flew too many expeditions in your own. One click opens everything in the expedition calculator.',
      },
      {
        kind: 'new',
        de: 'Neues Tool: der Expeditions-Rechner. Er zeigt die Caps nach den Punkten von Platz 1, ob deine Flotte sie und den größten Fund erreicht, alle Ereignisse mit Chance und Wert, die Kämpfe gegen Piraten und Aliens und den Ertrag pro Stunde. Aus deinen Schiffen (auch per Imperium einfügen) schlägt er die beste Expeditionsflotte vor.',
        en: 'New tool: the expedition calculator. It shows the caps by the points of rank 1, whether your fleet reaches them and the largest find, every event with its chance and value, the battles against pirates and aliens and the yield per hour. Out of your ships (also from a pasted empire page) it suggests the best expedition fleet.',
      },
    ],
  },
  {
    date: '2026-11-30',
    items: [
      {
        kind: 'fix',
        de: 'Bauliste: Schiffe, die gerade unterwegs sind und zurückkommen (Fleetsave), zählen als auf dem Planeten. Stationierst du Schiffe auf einem anderen Planeten, zieht die Bauliste mit: „+1 Schlachtschiff“ bleibt eins mehr als dort steht.',
        en: 'Build order: ships on their way that come back (fleet save) count as on the planet. When you station ships on another planet, the build order follows: "+1 battleship" stays one more than is there.',
      },
      {
        kind: 'fix',
        de: 'Bauliste: Schiffe und Verteidigung, die du hinzufügst, zählen ab dem, was auf dem Planeten steht. Stehen dort 7 Schlachtschiffe, ist „+1“ jetzt das 8. und wird nicht mehr sofort abgehakt.',
        en: 'Build order: ships and defense you add count from what is on the planet. With 7 battleships there, "+1" now means the 8th and is no longer checked off right away.',
      },
      {
        kind: 'new',
        de: 'Bauliste: Eine Kolonisierung, für die die Astrophysik nicht reicht, ist nicht mehr „nicht möglich“, sondern wird geplant und nur gewarnt – praktisch, um Planeten nacheinander zu rollen.',
        en: 'Build order: a colonization that your astrophysics does not allow is no longer "not possible" but planned with a warning, handy for rolling planets one after the other.',
      },
    ],
  },
  {
    date: '2026-11-29',
    items: [
      {
        kind: 'fix',
        de: 'Raid-Planer: Eine neue eigene Flotte zeigt die Antriebe gleich aus deinem synchronisierten Imperium statt „unbekannt“.',
        en: 'Raid planner: a new own fleet shows your drive levels from your synced empire right away instead of "unknown".',
      },
      {
        kind: 'fix',
        de: 'Retime: Zeigt die Übersicht die Schiffe einer feindlichen Flotte nicht (Spionagetechnik zu niedrig), blieb die Tabelle der Geschwindigkeiten leer. Jetzt wählst du das langsamste Schiff der Flotte, dann erscheinen die Geschwindigkeiten.',
        en: 'Retime: when the overview hides the ships of a hostile fleet (espionage technology too low), the speed table stayed empty. Now you pick the fleet\'s slowest ship and the speeds appear.',
      },
    ],
  },
  {
    date: '2026-11-28',
    items: [
      {
        kind: 'fix',
        de: 'Allianz-Fortschritt: Die Tabelle der Rangordnung läuft auf dem Handy nicht mehr rechts aus dem Bild. Jede Wertung steht dort in einer eigenen Zeile, darunter wer sie anführt und mit welchem Wert.',
        en: 'Alliance progress: the rank table no longer runs off the right edge on phones. Each condition gets its own line there, with who leads it and the value below.',
      },
      {
        kind: 'fix',
        de: 'Abzeichen Imperator: Wer das Imperium sehr oft synchronisiert, bekommt seinen Tag mit neuem Imperium jetzt wieder gutgeschrieben, ebenso die Ranglistenpunkte dafür. Ein Imperium zählt höchstens einmal pro Stunde, gerechnet ab dem letzten, das gezählt hat. Bisher musste seit dem zuletzt synchronisierten Imperium eine Stunde vergangen sein, bei häufigem Synchronisieren also nie. Das gilt genauso für Übersicht, Gebäude und Forschung. Die verpassten Tage mit neuem Imperium werden nachgetragen.',
        en: 'Imperator badge: if you sync your empire very often, your day with a new empire is credited again, as are its ranking points. An empire counts at most once an hour, from the last one that counted. Until now an hour had to pass since the last synced empire, which never happened when syncing often. The same applies to the overview, buildings and research. The missed days with a new empire are credited back.',
      },
      {
        kind: 'new',
        de: 'Catch-up-Bonus nahe am Rekord: Das Spiel gibt weniger Bonus, je näher ein Gebäude oder eine Forschung der Rekordstufe im Universum kommt. Kosten und Bauzeiten im Hub (Gebäude, Forschung, Bauliste, Auto-Plan, Ausbauberater) rechnen das jetzt mit. Die Rekorde kennt der Hub aus der Rekorde-Seite, die du jetzt synchronisieren kannst, und aus den Kosten deiner Gebäude- und Forschungsseiten.',
        en: 'Catch-up bonus near the record: the game gives less bonus the closer a building or research gets to the record level of the universe. Costs and build times in the hub (buildings, research, build order, auto plan, upgrade advisor) now take this into account. The hub knows the records from the records page, which you can now sync, and from the costs on your buildings and research pages.',
      },
    ],
  },
  {
    date: '2026-11-27',
    items: [
      {
        kind: 'fix',
        de: 'Raid-Planer: Ein Plan ohne eingetragene Flotten erkennt jetzt den Angriff, den du aus der Übersicht auf das Ziel gestartet hast, und übernimmt dessen Flotten als gestartet. Vorher blieb der Plan leer.',
        en: 'Raid planner: a plan without fleets entered now picks up the attack you launched on its target from the overview and takes over its fleets as launched. Before, the plan stayed empty.',
      },
      {
        kind: 'fix',
        de: 'Fleetsave aus Spionageberichten: Bei Planeten mit Solarsatelliten wird die Temperatur jetzt aus der Energie im Bericht bestimmt. Die Prüfung, ob seit dem Abflug Deuterium verbraucht wurde, ist dadurch genauer.',
        en: 'Fleet save from spy reports: for planets with solar satellites the temperature now comes from the energy in the report. The check whether deuterium was used since the departure is more accurate.',
      },
      {
        kind: 'fix',
        de: 'Fleetsave aus Spionageberichten: Die Rückrechnung nimmt jetzt die Energie aus dem Bericht. Bei Planeten mit Energiemangel und Solarsatelliten lag die berechnete Abflugzeit vorher teils daneben.',
        en: 'Fleet save from spy reports: the calculation now uses the energy shown in the report. For planets short of energy with solar satellites, the departure time was sometimes off before.',
      },
      {
        kind: 'fix',
        de: 'Aktivitätsmuster: Angriffe von Spielern der eigenen Allianz zählen nur noch als Aktivität, wenn der Kampf in der Ruhmeshalle steht. Ein Fleetsave auf einen Inaktiven, der nachts im Schlaf einschlägt, macht niemanden mehr nachts aktiv.',
        en: 'Activity pattern: attacks by players of your own alliance now only count as activity when the battle is in the battle hall. A fleet save on an inactive that hits at night while asleep no longer makes anyone look active at night.',
      },
      {
        kind: 'fix',
        de: 'Nachrichten synchronisieren: Spielernachrichten, die du erhalten hast, wurden manchmal fälschlich als „Seite aus einem anderen Universum“ abgelehnt, wenn mehrere davon auf einer Seite standen. Das passiert nicht mehr.',
        en: 'Syncing messages: player messages you received were sometimes wrongly refused as "page from another universe" when several of them were on one page. That no longer happens.',
      },
    ],
  },
  {
    date: '2026-11-26',
    items: [
      {
        kind: 'fix',
        de: 'Bauliste: Forschung oder Gebäude, die mehr kosten als der Speicher fasst, starten im Zeitplan erst, wenn die geplanten Transporte angekommen sind – nicht mehr schon, sobald der Speicher voll ist. Was kein Transport bringt, steht als „kein Transport geplant“ dabei.',
        en: 'Build order: research or buildings that cost more than the storage holds now start in the timeline once the planned transports have arrived, no longer as soon as the storage is full. What no transport brings is marked “no transport planned”.',
      },
      {
        kind: 'fix',
        de: 'Farm-Finder und Verteidigungsberater: Hat ein Spieler nach dem Spionagebericht oder einer anderen Sichtung Schiffe in Kämpfen verloren, rechnen beide nur noch mit dem, was übrig ist, und zeigen die Verluste an.',
        en: 'Farm finder and defense advisor: if a player lost ships in battles after the spy report or another sighting, both now count only what is left and show the losses.',
      },
      {
        kind: 'fix',
        de: 'Spielerprofil, Flotte: Schiffe, die der Spieler nach einer Sichtung in Kämpfen verloren hat, werden abgezogen und durchgestrichen gezeigt. Zeigt die Statistik seither deutlich weniger Flottenpunkte, weist ein Hinweis darauf hin.',
        en: 'Player page, fleet: ships the player lost in battles after a sighting are taken off and shown struck through. If the statistics show clearly fewer fleet points since, a note points it out.',
      },
      {
        kind: 'fix',
        de: 'Raid-Planung: Synchronisierst du nach einer Einladung deine Flotte in der Übersicht, ersetzt sie die leere Einladung, statt daneben zu landen. Die geplante Ankunftszeit bleibt beim Sync erhalten, und unter „Aktuelle Pläne“ steht die tatsächliche Ankunft daneben, wenn der Verband verzögert ist.',
        en: 'Raid planner: if you sync your fleet in the overview after an invitation, it replaces the empty invitation instead of landing next to it. The planned arrival time is kept on sync, and "Current plans" shows the actual arrival next to it when the ACS is delayed.',
      },
      {
        kind: 'new',
        de: 'Farm-Finder: Neuer Reiter „Flotten“ – die lohnendsten ausspionierten Flotten zum Zerstören, nach Trümmerfeld und Beute, am höchsten gewichtet bis 30 % deiner eigenen Flotte. Alte Flottenberichte zählen weniger, die Flugzeit gilt für deine Kampfflotte (langsamstes Schiff), und auf Knopfdruck simuliert der Hub deine Kampfschiffe gegen die ersten Ziele und sortiert nach dem simulierten Gewinn.',
        en: 'Farm finder: new tab "Fleets" – the most rewarding spied fleets to destroy, by debris field and loot, weighted highest up to 30 % of your own fleet. Old fleet reports count less, the flight time is that of your combat fleet (slowest ship), and at the push of a button the hub simulates your combat ships against the first targets and sorts by the simulated profit.',
      },
    ],
  },
  {
    date: '2026-11-25',
    items: [
      {
        kind: 'new',
        de: 'Allianz-Ziele: Das Spionage-Ziel zählt jetzt die lohnenswerten Spieler statt der Inaktiven – die besten 25 % der Gesamtpunkte und alle mit einer Flotte ab 20 % der durchschnittlichen Flottenpunkte der Allianz.',
        en: 'Alliance goals: the espionage goal now counts the worthwhile players instead of the inactive ones – the best 25 % in total points and everyone with a fleet of at least 20 % of the average fleet points of the alliance.',
      },
      {
        kind: 'new',
        de: 'Rangabzeichen: Die Wertung „Bestes Verhältnis Beute zu Verlust“ zählt nur noch die letzten 30 Tage – ein einzelner perfekter Kampf hält den Rang nicht mehr für immer.',
        en: 'Rank badge: the ranking "Best ratio of loot to losses" now counts only the last 30 days – a single perfect battle no longer keeps it forever.',
      },
      {
        kind: 'new',
        de: 'Aktivität: Neben dem Wechsel in den Urlaubsmodus erscheint jetzt auch, wenn ein Spieler aus dem Urlaub zurückkommt.',
        en: 'Activity: besides entering vacation mode, the log now also shows when a player comes back from vacation.',
      },
      {
        kind: 'new',
        de: 'Inaktivität: Ein zurückgerechneter Fleetsave zählt jetzt als bewiesene Aktivität des Spielers – wer gerade gesavet hat, gilt nicht als inaktiv.',
        en: 'Inactivity: a worked-back fleet save now counts as proven activity of the player – someone who just saved is not considered inactive.',
      },
      {
        kind: 'new',
        de: 'Fleetsaves auf der Aktivitätsseite: Zurückgerechnete Fleetsaves erscheinen im Aktivitätslog als eigene Art „Fleetsave“ und führen zum Spionageverlauf des Planeten. In den neuesten Spionageberichten lässt sich mit „Nur Fleetsaves“ auf solche Berichte filtern.',
        en: 'Fleet saves on the activity page: worked-back fleet saves show in the activity log as their own kind "Fleet save" and lead to the spy history of the planet. The latest spy reports can be filtered to them with "Only fleet saves".',
      },
      {
        kind: 'fix',
        de: 'Fleetsave-Rückrechnung: Mehrere Spionageberichte zum selben Fleetsave werden zusammengefasst und grenzen die Abflugzeit gemeinsam ein, statt als zwei Saves mit einer Sekunde Abstand zu erscheinen. Eine verbleibende Spanne heißt jetzt eindeutig „Abflug zwischen … und …“.',
        en: 'Fleet save calculation: several spy reports of the same fleet save are combined and narrow the departure together instead of showing as two saves one second apart. A remaining window now reads clearly as "departure between … and …".',
      },
      {
        kind: 'new',
        de: 'Aktivitätsmuster: Ein zurückgerechneter Fleetsave ist eine bewiesene Aktivität des Spielers und erscheint jetzt als eigener Punkt „Fleetsave“ auf der Zeitleiste.',
        en: 'Activity pattern: a worked-back fleet save is proven activity of the player and now shows as its own "Fleet save" mark on the timeline.',
      },
      {
        kind: 'new',
        de: 'Spionageberichte rechnen Fleetsaves zurück: Zeigen Metall und Kristall eines Berichts auf dieselbe Sekunde, zu der der Planet leer war, hat der Spieler vermutlich alles in den Fleetsave mitgenommen. Der Verlauf des Ziels zeigt die Abflugzeit (mit Produktionsmaximierung, Positionsbonus und Rohstoffgeschwindigkeit gerechnet), ob Deuterium auch passt, und übernimmt sie per Link mit Koordinaten und Antrieben in den Flugzeitrechner. In den neuesten Berichten markiert „Fleetsave“ solche Berichte.',
        en: 'Spy reports work back fleet saves: when metal and crystal of a report point to the same second the planet was empty, the player probably took everything along on a fleet save. The target\'s history shows the departure (calculated with mining research, position bonus and resource speed), whether deuterium fits too, and takes it with coordinates and drives into the flight calculator by link. In the latest reports "Fleet save" marks such reports.',
      },
    ],
  },
  {
    date: '2026-11-24',
    items: [
      {
        kind: 'new',
        de: 'Aktivität hat jetzt Tabs: Neben dem Aktivitätslog zeigt „Hub-Aktivität“, was die Mitglieder im Hub tun – wer welche neuen Galaxie-Systeme, Spionageberichte oder Statistiken synchronisiert hat, wer kommentiert, Angriffe plant und Ziele reserviert. Mehrere Synchronisierungen kurz hintereinander stehen zusammen in einem Eintrag.',
        en: 'Activity now has tabs: next to the activity log, "Hub activity" shows what members do in the hub – who synced which new galaxy systems, espionage reports or statistics, who comments, plans attacks and claims targets. Several syncs in a row make one entry.',
      },
      {
        kind: 'fix',
        de: 'Ankommende Rohstoffe: Der Rückflug eines eigenen Transports wird dem Startplaneten nicht mehr mit der Ladung gutgeschrieben – die Rohstoffe werden ja am Ziel abgeladen. Ein zurückgerufener Transport bringt seine Ladung weiterhin zurück.',
        en: 'Incoming resources: the return flight of an own transport no longer credits its cargo to the planet it left, since the resources are unloaded at the target. A recalled transport still brings its cargo back.',
      },
      {
        kind: 'fix',
        de: 'Bauliste: Ist die Kolonisierung schon unterwegs, wird der geplante Planet jetzt mit den Rohstoffen gegründet, die das Kolonieschiff mitbringt – bei der Landung bzw. sofort, wenn es schon gelandet ist. Schritte wie die Roboterfabrik, die das mitgebrachte Deuterium brauchen, sind damit gleich am Anfang planbar.',
        en: 'Build order: when the colonization is already on its way, the planned planet is now founded with the resources the colony ship brings, at its landing or right away once it has landed. Steps like the robot factory that need the deuterium brought along can be planned right at the start.',
      },
      {
        kind: 'fix',
        de: 'Bauliste: Der Löschen-Knopf löscht nicht mehr die ganze Bauliste aller Planeten, sondern leert nur noch die Schritte des gerade angezeigten Planeten. Andere und geplante Planeten bleiben erhalten.',
        en: 'Build order: the delete button no longer deletes the whole build order of every planet; it only clears the steps of the planet shown. Other and planned planets stay.',
      },
    ],
  },
  {
    date: '2026-11-23',
    items: [
      {
        kind: 'new',
        de: 'Aktivitätsmuster: „Im Hub“ und „Synchronisiert“ sind zu einem Hinweis „Im Hub / synchronisiert“ zusammengefasst, der höchstens einmal je Stunde zählt. So überdecken Mitglieder, die viel synchronisieren oder den Hub lange offen haben, nicht mehr die übrigen Hinweise.',
        en: 'Activity pattern: "In the hub" and "Synced" are merged into one source "In the hub / synced" that counts at most once an hour, so members who sync a lot or keep the hub open no longer drown out the other evidence.',
      },
      {
        kind: 'new',
        de: 'Spielerseite: Der neue Abschnitt „Flotte“ zeigt Schiff für Schiff, welche Flotte ein Spieler hat oder zuletzt hatte, aus Spionageberichten, Kämpfen und Anflügen. Spionageberichte mehrerer Planeten kurz nacheinander werden zusammengezählt und mit den Flottenpunkten der Statistik verglichen, damit eine verlegte Flotte nicht doppelt zählt. Bei Mitgliedern zählt das Imperium mit, samt den geteilten Flotten im Flug. Alle Sichtungen lassen sich aufklappen.',
        en: 'Player page: the new section "Fleet" shows ship by ship which fleet a player has or last had, from spy reports, battles and incoming fleets. Spy reports of several planets taken close together are added up and compared with the fleet points of the statistics, so a fleet that moved does not count twice. For members the empire page counts too, with the shared fleets in flight. All sightings can be expanded.',
      },
      {
        kind: 'new',
        de: 'Rangliste: Ein eingefügtes Spielerprofil bringt 1 Punkt, wenn es etwas Neues enthielt, zum Beispiel geänderte Kampfwerte, je Spieler höchstens einmal am Tag; im Recap zählt es genauso. Profile, die du schon früher eingefügt hast, wurden rückwirkend gutgeschrieben.',
        en: 'Ranking: a pasted player profile earns 1 point when it held something new, such as changed fight statistics, at most once a day per player; the recap counts it the same way. Profiles you pasted before were credited retroactively.',
      },
      {
        kind: 'new',
        de: 'Expeditionen: Verluste werden jetzt mitgezählt und von den Punkten abgezogen. Kämpfe gegen Piraten und Aliens bringen ihre Verluste aus dem Bericht mit; bei einem Schwarzen Loch kennt der Hub die verlorene Flotte, wenn deine Flottenliste sie gezeigt hat, sonst trägst du die Schiffe in der Liste der Expeditionen von Hand ein.',
        en: 'Expeditions: losses now count and are subtracted from the points. Fights with pirates and aliens bring their losses from the report; for a black hole the hub knows the lost fleet when your fleet list showed it, otherwise you enter the ships by hand in the list of expeditions.',
      },
      {
        kind: 'fix',
        de: 'Recap: Im Abschnitt Rangabzeichen kleben Name, Rangwechsel und Wertungen nicht mehr aneinander; jede gewonnene oder verlorene Wertung steht in einer eigenen Zeile.',
        en: 'Recap: in the rank badge section name, rank change and rankings no longer run together; each ranking taken over or lost stands on its own line.',
      },
      {
        kind: 'fix',
        de: 'Rangliste: Eine hochgeladene universe.json bringt nicht mehr pauschal 100 Punkte, sondern je nach Anteil der Systeme, die sie aufgefrischt hat: das ganze Universum frisch 100, nur ein paar Systeme entsprechend weniger (höchstens 100 pro Woche).',
        en: 'Ranking: an uploaded universe.json no longer earns a flat 100 points but according to the share of systems it refreshed: the whole universe fresh 100, only a few systems correspondingly less (at most 100 a week).',
      },
      {
        kind: 'fix',
        de: 'Rangabzeichen: Es steht jetzt auch bei den Mitgliedern, die gerade online sind, und in der Anzeige, wer dasselbe System oder Spielerprofil gerade ansieht.',
        en: 'Rank badge: it now also shows for the members currently online and in the note on who else is viewing the same system or player profile.',
      },
      {
        kind: 'new',
        de: 'Rangabzeichen: Zerstörte und verlorene Units zählen jetzt, was deine eigenen Flotten abgeschossen und verloren haben, wie „real“ auf der Spielerkarte. Ganz genau wird es, wenn du deine Spielerkarte einfügst (im Popup die Tabelle markieren und kopieren); Kämpfe danach rechnet der Hub dazu. Ohne Karte schätzt er aus deinen Kampfberichten.',
        en: 'Rank badge: units destroyed and lost now count what your own fleets shot down and lost, like "actually" on the player card. It gets exact when you paste your player card (select and copy the table in the popup); the hub adds the fights after it. Without a card it estimates from your battle reports.',
      },
      {
        kind: 'fix',
        de: 'Rangabzeichen: Kämpfe auf Expeditionen gegen Piraten und Aliens zählen nicht mehr als zerstörte oder verlorene Units, genau wie auf der Spielerkarte im Spiel. „Meiste verlorene Units“ heißt jetzt ohne „Trostrang“.',
        en: 'Rank badge: fights on expeditions against pirates and aliens no longer count as units destroyed or lost, just like the player card in the game. "Most units lost" is now named without "consolation rank".',
      },
      {
        kind: 'new',
        de: 'Bash-Limit: Der Hub zählt deine Angriffe aus deinen synchronisierten Kampfberichten. Im Spielerprofil siehst du z. B. „Bash 3/10“ für den Spieler und „1/3“ je Planet und Mond, dazu wann der nächste Angriff wegfällt bzw. wann du wieder angreifen darfst. In der Galaxieansicht steht es neben Planet, Mond und Spieler. Jedes Mitglied hat sein eigenes Limit; ein Angriff zählt 24 Stunden ab dem Einschlag.',
        en: 'Bash limit: the hub counts your attacks from the battle reports you synced. The player profile shows e.g. "Bash 3/10" for the player and "1/3" per planet and moon, plus when the next attack drops out or when you may attack again. The galaxy view shows it next to planet, moon and player. Every member has their own limit; an attack counts for 24 hours from its impact.',
      },
      {
        kind: 'new',
        de: 'Rangabzeichen: „Meiste Flottenpunkte“ zählt jetzt auch ohne Flottenstatistik. Die Flotte kommt aus deinem Imperium-Sync (mit fliegenden Flotten), sobald der neuer ist als die Statistik, also schon im Early Game vor Spionage 6. In der Rangordnung steht, woher der Wert stammt.',
        en: 'Rank badge: "Most fleet points" now counts without fleet statistics too. The fleet comes from your empire sync (with fleets in flight) whenever it is newer than the statistics, so already in the early game before espionage 6. The rank order shows where the value comes from.',
      },
      {
        kind: 'new',
        de: 'Neues Rangabzeichen: Wer unter den Mitgliedern bei Flotten-, Forschungs-, Gebäude- oder Gesamtpunkten, zerstörten oder verlorenen Units, erbeuteten Rohstoffen, Siegesserie, Verhältnis Beute zu Verlust oder angegriffenen Spielern vorne liegt, bekommt je einen Punkt. Daraus wird ein Rang vom Gefreiten bis zum Marschall, der vor deinem Namen steht, überall im Hub. Wer welche Wertung hält, steht im Allianz-Fortschritt unter „Streaks & Abzeichen“; Beförderungen erscheinen im Recap.',
        en: 'New rank badge: whoever leads the members in fleet, research, building or total points, units destroyed or lost, resources captured, win streak, ratio of loot to losses or players attacked gets one point each. That makes a rank from private to marshal shown before your name everywhere in the hub. Who holds which ranking is listed in the alliance progress under "Streaks & badges"; promotions show in the recap.',
      },
      {
        kind: 'fix',
        de: 'Ingame-Nachrichten: Empfangene Spielernachrichten werden wieder synchronisiert. Seit dem letzten pr0game-Update fehlt bei Nachrichten, die nur an dich gingen, die „An:“-Zeile, deshalb kamen bisher nur deine gesendeten Nachrichten an. Synchronisiere die Nachrichtenseite einfach noch einmal.',
        en: 'In-game messages: received player messages sync again. Since the latest pr0game update, messages sent only to you lack the "To:" line, so only your sent messages arrived. Just sync the messages page once more.',
      },
      {
        kind: 'fix',
        de: 'Trümmerfeld-Finder: Recyclerberichte neuerer Spielversionen, in denen die Größe des Trümmerfelds fehlt, werden wieder erkannt. Der Rest eines Feldes ergibt sich aus den noch benötigten Recyclern.',
        en: 'Debris finder: recycling reports of newer game versions that leave out the size of the debris field are recognized again. The rest of a field follows from the recyclers still needed.',
      },
    ],
  },
  {
    date: '2026-11-22',
    items: [
      {
        kind: 'fix',
        de: 'pr0game-Tools, Auto-Plan: Schritte, die ein Ziel erreichen, stehen in der Liste wieder in einer Zeile, statt ihre Spalten untereinander zu zeigen.',
        en: 'pr0game tools, auto-plan: steps that reach a target sit on one line of the list again instead of showing their columns stacked.',
      },
      {
        kind: 'new',
        de: 'Inaktivität: Aktivitätsmarken in der Galaxie senken den Inaktivitäts-Wert nicht mehr – gefarmte Spieler bekommen sie auch durch Angriffe anderer. Wiederholte erfolgreiche Farm-Angriffe von Hub-Mitgliedern auf einen Spieler erhöhen ihn dagegen.',
        en: 'Inactivity: galaxy activity marks no longer lower the inactivity score, farmed players get them from others\' attacks too. Repeated successful farm raids of hub members on a player raise it instead.',
      },
      {
        kind: 'fix',
        de: 'Bauliste: Ein neu hinzugefügter Transport wird nicht mehr sofort abgehakt, nur weil schon früher eine Flotte zum selben Ziel geflogen ist. Er gilt erst als erledigt, wenn danach eine passende Flotte losfliegt.',
        en: 'Build order: a newly added transport is no longer checked off right away just because a fleet flew to the same target before. It only counts as done once a matching fleet leaves after it was added.',
      },
      {
        kind: 'fix',
        de: 'Expo-Deck: Bei unsicheren „Nichts“-Expos zeigt „Gezogen im aktuellen Deck“ jetzt die Spanne und den erwarteten Wert (z. B. „25–26 (≈ 25,4)“) statt nur einer Kommazahl.',
        en: 'Expedition deck: with uncertain "Nothing" expeditions, "Drawn in the current deck" now shows the range and the expected value (e.g. "25–26 (≈ 25.4)") instead of a bare decimal.',
      },
      {
        kind: 'fix',
        de: 'Bauliste: Die Zeile „Weitere Planeten der Bauliste“ bricht auf dem Handy um und läuft nicht mehr über den Bildschirmrand.',
        en: 'Build order: the line "Other planets of the build order" wraps on phones and no longer runs off the screen.',
      },
      {
        kind: 'fix',
        de: 'Bauliste: Ein Transport mit fester Abflug- oder Ankunftszeit wird nicht mehr sofort abgehakt, wenn er dran ist. Nur eine Flotte, die zur geplanten Zeit fliegt, hakt ihn ab – frühere Flüge auf derselben Strecke zählen nicht mehr.',
        en: 'Build order: a transport with a set departure or arrival time is no longer checked off right away when it is next. Only a fleet flying at the planned time checks it off; earlier flights on the same route no longer count.',
      },
    ],
  },
  {
    date: '2026-11-21',
    items: [
      {
        kind: 'fix',
        de: 'Rückblick: Syncs zählen nicht mehr bei jedem Neuladen. Die eigene Übersicht zählt höchstens alle 15 Minuten, Imperium, Gebäude, Forschung, Werft und Flotten höchstens einmal pro Stunde, der Markt einmal am Tag, eine Spielerkarte einmal pro Spieler und die Galaxie nur, wenn sich im System etwas geändert hat. Neue Spionage-, Kampf- und Transportberichte zählen weiter jedes Mal; synchronisiert wird weiterhin alles.',
        en: 'Recap: syncs no longer count on every reload. Your own overview counts at most every 15 minutes, Imperium, buildings, research, shipyard and fleets at most once an hour, the marketplace once a day, a player card once per player and the galaxy only when something in the system changed. New spy, battle and transport reports still count every time; everything is still synced.',
      },
      {
        kind: 'new',
        de: 'Abzeichen auf dem Handy: Lange auf ein Abzeichen drücken zeigt, wofür es steht, welche Stufe erreicht ist und was zur nächsten fehlt.',
        en: 'Badges on phones: press and hold a badge to see what it stands for, the level reached and what the next one needs.',
      },
      {
        kind: 'new',
        de: 'Neues Abzeichen „Lebende Legende“ mit Adler: ein Sonderachievement, das nicht erspielt, sondern nur von den Hub-Admins verliehen wird.',
        en: 'New badge "Living legend" with an eagle: a special achievement that cannot be earned, only the hub admins award it.',
      },
      {
        kind: 'new',
        de: 'Verteidigungsberater: „Mit Forschung vergleichen“ zeigt, ob es günstiger ist, einen Teil der Rohstoffe in Waffen-, Schild- oder Raumschiffpanzerungstechnik statt in Verteidigung zu stecken – mit Forschungskosten, Forschungszeit, der dann noch nötigen Verteidigung und den Gesamtkosten.',
        en: 'Defense advisor: "Compare with research" shows whether it is cheaper to put part of the resources into weapons, shielding or armour technology instead of defense – with research costs, research time, the defense still needed and the total costs.',
      },
    ],
  },
  {
    date: '2026-11-20',
    items: [
      {
        kind: 'fix',
        de: 'Beuteabrechnung: Wer laut Kampfbericht mitgekämpft hat, aber keine Flotte im Plan hatte, ist jetzt auch dabei – Mitglieder mit Namen, andere Spieler als Gäste.',
        en: 'Loot settlement: whoever fought in the battle report without a fleet in the plan now takes part too – members by name, other players as guests.',
      },
      {
        kind: 'fix',
        de: 'Beuteabrechnung: Das Deuterium für die Angriffsflüge wird jetzt auch aus dem Kampfbericht berechnet, wenn der Plan schon vorher bestand oder ein Gast mitgeflogen ist. Bei Kampfberichten von vorher den Bericht einmal neu einfügen.',
        en: 'Loot settlement: the deuterium of the attack flights is now also computed from the battle report when the plan existed before or a guest flew along. For battle reports from before, paste the report once more.',
      },
      {
        kind: 'fix',
        de: 'Loot-Abrechnung auf dem Handy: Die Teilnehmer sind übersichtlicher, die Eingabefelder stehen sauber untereinander, und die Erklärung zum Anteil steckt im Info-Symbol statt als langer Text im Feld.',
        en: 'Loot settlement on phones: the participants are easier to read, the inputs line up, and the explanation of the share sits behind the info icon instead of a long text in the field.',
      },
      {
        kind: 'fix',
        de: 'Loot-Rechner: Das Deuterium für die Angriffsflüge wird jetzt auch dann aus dem Kampfbericht berechnet, wenn sonst nichts eingefügt wurde. Antriebsstufen braucht es dafür nicht mehr; Treibstoffeffizienz wird aus dem Imperium übernommen, sonst mit 0 % gerechnet.',
        en: 'Loot calculator: the deuterium of the attack flights is now computed from the battle report even when nothing else was pasted. Drive levels are no longer needed for it; fuel efficiency is taken from the empire, else 0 % is assumed.',
      },
      {
        kind: 'fix',
        de: 'Raid-Planer: Ein gestarteter Verband wird nicht mehr fälschlich als verzögert angezeigt. Flotten, die schon fliegen, landen mit der Ankunft aus der Übersicht, statt so gerechnet zu werden, als würden sie jetzt erst starten.',
        en: 'Raid planner: an ACS in flight is no longer shown as delayed by mistake. Fleets already on their way land at the arrival from the overview instead of being counted as launching now.',
      },
      {
        kind: 'fix',
        de: 'Raid-Planer: Bei einem fliegenden Verband ist der Anführer jetzt die oberste Flotte des Verbands aus der Übersicht, nicht mehr der nach Planung zuerst Startende (oft der Ersteller des Plans).',
        en: 'Raid planner: for an ACS in flight the lead is now the fleet listed first in the overview, no longer the one planned to launch first (often whoever created the plan).',
      },
      {
        kind: 'fix',
        de: 'Fremdspionage zählt nicht mehr als Angriff: keine Angriffsmeldung mehr dafür, und unter Flotte wird sie nicht mehr rot als feindlich angezeigt. Die Einstellung „Auch feindliche Spionage melden“ entfällt.',
        en: 'Hostile espionage no longer counts as an attack: no attack notification for it any more, and under Fleet it is no longer shown in red as hostile. The setting "Also report hostile espionage" is gone.',
      },
      {
        kind: 'fix',
        de: 'Bauliste: Die Zeile mit ankommenden Rohstoffen bricht auf dem Handy um, statt über den Rand hinauszulaufen.',
        en: 'Build list: the line of incoming resources wraps on phones instead of running past the edge.',
      },
    ],
  },
  {
    date: '2026-11-19',
    items: [
      {
        kind: 'fix',
        de: 'Galaxie: Eine alte, erneut eingefügte Galaxie-Kopie zählt nicht mehr als frische Ansicht und bringt keine Punkte mehr.',
        en: 'Galaxy: an old galaxy copy pasted again no longer counts as a fresh view and earns no points.',
      },
      {
        kind: 'fix',
        de: 'Fleetsave: In der Nacht der Zeitumstellung stimmt das Zeitfenster wieder; Beuteabrechnung: doppeltes Wieder-Öffnen vergisst keine erledigten Lieferungen mehr.',
        en: 'Fleet save: the time window is right again on the night of a daylight saving switch; loot settlement: reopening twice no longer forgets finished deliveries.',
      },
      {
        kind: 'fix',
        de: 'Push und Discord: Wird ein Mitglied mit Gebäude-Erinnerung oder Bauauftrag aus der Allianz entfernt, kommen die Benachrichtigungen der übrigen Mitglieder wieder an.',
        en: 'Push and Discord: removing a member with a building alert or build order no longer stops the notifications of the other members.',
      },
      {
        kind: 'fix',
        de: 'Beuteabrechnung: Nimmt ein Platzhalter-Mitglied seine Einladung an, bleiben seine Korrekturen und offenen Lieferungen erhalten.',
        en: 'Loot settlement: when a placeholder member accepts their invitation, their corrections and open deliveries are kept.',
      },
      {
        kind: 'fix',
        de: 'Galaxie: Eine abgeschnittene Textkopie meldet Trümmerfelder nach dem Schnitt nicht mehr als geräumt.',
        en: 'Galaxy: a cut-off text copy no longer reports the debris fields after the cut as cleared.',
      },
      {
        kind: 'fix',
        de: 'Admin: Das Zurücknehmen eines Statistik-Syncs löscht nur noch dessen eigene Zeilen, nicht die übrigen Seiten desselben Updates.',
        en: 'Admin: taking back a statistics sync removes only its own lines, not the other pages of the same update.',
      },
      {
        kind: 'fix',
        de: 'Galaxieansicht, Farmliste und Spionageberichte laden schneller.',
        en: 'Galaxy view, farm finder and spy reports load faster.',
      },
      {
        kind: 'new',
        de: 'Rangliste: Eine aktuelle universe.json bringt einmal pro Woche 100 Punkte.',
        en: 'Ranking: an up-to-date universe.json earns 100 points once a week.',
      },
      {
        kind: 'fix',
        de: 'Discord-Wochenrückblick: Fällt der Montag aus, kommt der Rückblick später in der Woche; nach dem Ende einer Runde gibt es noch einen letzten Rückblick.',
        en: 'Weekly recap on Discord: if Monday is missed, the recap comes later that week; after a round ends there is one last recap.',
      },
      {
        kind: 'fix',
        de: 'Allianzziele: Das Spionage-Ziel zählt für alle Mitglieder und im Discord-Rückblick gleich und lässt die ganze eigene Allianz aus; die Fortschrittsseite lädt schneller.',
        en: 'Alliance goals: the spy goal counts the same for every member and in the Discord recap and leaves out the whole own alliance; the progress page loads faster.',
      },
      {
        kind: 'fix',
        de: 'Rangliste: Ein universe.json-Upload zählt nicht mehr als Galaxie-Sync für Punkte und das Kartograph-Abzeichen.',
        en: 'Ranking: a universe.json upload no longer counts as galaxy syncs for points and the cartographer badge.',
      },
      {
        kind: 'fix',
        de: 'Statistik: Spieler mit einer Notiz zeigen wie in der Übersicht das Stift-Symbol neben dem Namen, die Notiz steht im Tooltip.',
        en: 'Statistics: players with a note show the pencil icon next to their name like on the overview, with the note as tooltip.',
      },
      {
        kind: 'new',
        de: 'Flotten- und Expeditionsslots: Im Imperium über den Flottenbewegungen und auf der Expeditionsseite siehst du, wie viele Slots belegt und frei sind und wann der nächste frei wird. Auf Wunsch meldet dich der Hub, wenn eine Expedition zurück ist oder verloren ging und ihr Slot frei wird (Konto → Benachrichtigungen).',
        en: 'Fleet and expedition slots: the Imperium (above the fleet movements) and the Expeditions page show how many slots are taken and free and when the next one becomes free. If you like, the hub tells you when an expedition is back or was lost and its slot is free (Account → Notifications).',
      },
      {
        kind: 'fix',
        de: 'Spielerprofil: Beim Speichern der Notiz erscheint jetzt eine Bestätigung, Enter speichert ebenfalls. Die Überschriften heißen kurz „Notiz“ und „Kommentare“.',
        en: 'Player profile: saving the note now shows a confirmation, Enter saves as well. The headings are simply "Note" and "Comments".',
      },
      {
        kind: 'new',
        de: 'Aktivitätslog: Zeigt jetzt an, wenn sich ein Spieler umbenannt hat (alter und neuer Name) und wenn ein Spieler neu im Urlaubsmodus ist.',
        en: 'Activity log: now shows when a player renamed themselves (old and new name) and when a player is newly in vacation mode.',
      },
      {
        kind: 'new',
        de: 'Farm-Finder: Neue Checkbox, um Spieler mit Noobschutz (n) aus den Zielen auszublenden.',
        en: 'Farm finder: new checkbox to hide players under noob protection (N) from the targets.',
      },
      {
        kind: 'fix',
        de: 'Recap: Es zählen nur noch Syncs, die etwas Neues gebracht haben – wer dieselben Nachrichten nochmal einfügt, bekommt keinen weiteren Sync.',
        en: 'Recap: only syncs that brought something new count now – pasting the same messages again adds no further sync.',
      },
      {
        kind: 'new',
        de: 'Recap: Neben Woche, Vorwoche und 30 Tagen gibt es jetzt „Seit Start“ – der Rückblick auf das ganze Universum seit seinem ersten Tag.',
        en: 'Recap: besides the week, last week and 30 days there is now "Since the start" – the look back on the whole universe since its first day.',
      },
      {
        kind: 'fix',
        de: 'Recap: Die Syncs der letzten zwei Wochen vor dem Start des Recaps zählen jetzt mit – bisher standen dort nur die Syncs seit heute.',
        en: 'Recap: the syncs of the two weeks before the recap started now count too – so far it only showed the syncs since today.',
      },
      {
        kind: 'new',
        de: 'Recap: Unter Allianz-Fortschritt gibt es einen neuen Tab mit dem Rückblick der Allianz auf die Woche, die Vorwoche oder 30 Tage – Syncs, aktive Mitglieder, Punkte, neue Abzeichen, Highlights und wo noch was geht, jeweils im Vergleich zu vorher. Zum Teilen als Bild herunterladen oder als Text kopieren; Admins posten ihn direkt in den Discord-Kanal der Allianz und können ihn dort jeden Montag automatisch erscheinen lassen.',
        en: 'Recap: the alliance progress page has a new tab looking back on the week, last week or 30 days – syncs, active members, points, new badges, highlights and room to grow, each compared with before. Download it as an image or copy it as text to share it; admins post it straight to the alliance’s Discord channel and can have it appear there every Monday.',
      },
      {
        kind: 'new',
        de: 'Farm-Finder: Das Risiko hat jetzt die Stufen „vertretbar“ und „riskant“. Nach der Simulation zählt, wie viel deiner Flotte draufgeht: nur bei Sieg in allen Durchläufen bis 10 % schwach, bis 30 % vertretbar, bis 50 % riskant, sonst stark.',
        en: 'Farm finder: the risk now has the levels "acceptable" and "risky". After the simulation it counts how much of your fleet you lose: only for a win in every run, up to 10 % weak, up to 30 % acceptable, up to 50 % risky, else strong.',
      },
      {
        kind: 'fix',
        de: 'Farm-Finder: Nach der Simulation gilt ein Ziel nur noch als schwach, wenn der Angriff sicher gewonnen wird und klar Gewinn bringt – frisst der Verlust die Beute größtenteils auf, steht es als stark da.',
        en: 'Farm finder: after the simulation a target only counts as weak when the attack is won for sure and clearly pays off – if the losses eat up most of the loot, it shows as strong.',
      },
      {
        kind: 'new',
        de: 'Farm-Finder: Die Ziele stehen jetzt standardmäßig nach Inaktivität und Risiko sortiert, erst dann nach Beute – starke aktive Spieler rutschen nach unten. Das Risiko vergleicht Flotte und Verteidigung des Ziels (Verteidigung zählt doppelt) mit deiner eigenen Flotte; bis 30 % gilt als schwach. Neu sind die Sortierungen „Schaffbar“, „Schwächste zuerst“ und „Trümmerfeld der Flotte“, ein Filter für die Stärke, ein Hinweis „Flotte steht“ bei lange Inaktiven mit Flotte und ein Knopf, der deine Flotte gegen die ersten 20 Ziele simuliert.',
        en: 'Farm finder: targets are now sorted by inactivity and risk first, loot second – strong active players move down. The risk compares the target’s fleet and defense (defense counts twice) with your own fleet; up to 30 % counts as weak. New: the orders "Beatable", "Weakest first" and "Debris of the fleet", a strength filter, a "Fleet standing" note for long inactive players with a fleet, and a button that simulates your fleet against the first 20 targets.',
      },
      {
        kind: 'new',
        de: 'Auf vielen Seiten (z. B. Imperium, Marktplatz, Statistik, Spionage) öffnet ein Sync-Knopf oben rechts direkt das Schnell-Synchronisieren; in der Galaxie steckt er im „…“-Menü.',
        en: 'Many pages (e.g. empire, market, statistics, espionage) have a sync button at the top right that opens the quick sync right away; in the galaxy it sits in the "…" menu.',
      },
      {
        kind: 'new',
        de: 'Spielerprofil und Online-Liste: Ein Klick auf die Abzeichen öffnet den Fortschritt mit dem Tab „Serien & Abzeichen“.',
        en: 'Player profile and online list: clicking the badges opens the progress page on the "Streaks & badges" tab.',
      },
      {
        kind: 'new',
        de: 'Den Autoplan gibt es jetzt auch als öffentliches pr0game-Tool ohne Login: Ziele eintragen, Gebäude- und Forschungsseite einfügen (oder einen neuen Planeten planen) und die schnellste Bauliste im Browser suchen lassen, als Link teilbar.',
        en: 'The auto plan is now also a public pr0game tool without login: enter targets, paste the buildings and research page (or plan a new planet) and let the browser find the fastest build order, shareable as a link.',
      },
    ],
  },
  {
    date: '2026-11-18',
    items: [
      {
        kind: 'new',
        de: 'Spielerprofil: Bei Allianzmitgliedern stehen die erreichten Abzeichen neben Name und Allianz, die höchsten zuerst.',
        en: 'Player profile: for alliance members the reached badges show next to name and alliance, the highest first.',
      },
      {
        kind: 'fix',
        de: 'Abzeichen: Miner gibt es schon, wenn die Bauliste 5 Tage vorausplant; die Stufen des Kartographen sind niedriger (40 / 400 / 4000 / 8000 / 12000), damit sie in der Laufzeit eines Universums erreichbar sind.',
        en: 'Badges: Miner now needs a build order planning 5 days ahead; the Cartographer levels are lower (40 / 400 / 4000 / 8000 / 12000), so they can be reached within the lifetime of a universe.',
      },
      {
        kind: 'new',
        de: 'Serien, Abzeichen und Rangliste: Die Allianz-Gesundheit heißt jetzt Allianz-Fortschritt (Medaillen-Symbol im Menü) und hat Tabs. Unter „Serien & Abzeichen“ siehst du, wer wie viele Tage in Folge synchronisiert und welche der 14 Abzeichen (z. B. Imperator, Kartograph, Späher, Fleeter) in welcher Stufe erreicht sind; die „Rangliste“ zeigt die Punkte der Woche für nützliche Syncs. Die drei höchsten Abzeichen stehen auch neben dem Namen in der Online-Liste.',
        en: 'Streaks, badges and ranking: the alliance health is now called alliance progress (medal icon in the menu) and has tabs. "Streaks & badges" shows who syncs how many days in a row and which of the 14 badges (e.g. Imperator, Cartographer, Scout, Fleeter) they reached at which level; the "Ranking" shows the points of the week for useful syncs. The top three badges also show next to the name in the online list.',
      },
      {
        kind: 'new',
        de: 'Übersicht aufgeräumt: Erste Schritte, „Was soll ich als Nächstes einfügen?“ und die Allianz-Ziele stecken in einem eingeklappten Bereich „Sync & Ziele“. Seine Zeile zeigt auf einen Blick deine Frische, wichtige Hinweise und die erreichten Ziele.',
        en: 'Tidier overview: first steps, "What should I paste next?" and the alliance goals sit in one folded section "Sync & goals". Its row shows your freshness, important hints and the goals reached at a glance.',
      },
      {
        kind: 'new',
        de: 'Frische-Wert: Zeigt von 0 bis 100, wie aktuell deine eigenen Seiten im Hub sind – bei den Sync-Hinweisen und für alle Mitglieder unter Allianz-Fortschritt. Dazu gibt es Allianz-Ziele auf der Übersicht und unter Allianz-Fortschritt (Galaxie-Abdeckung, vollständige Statistik, Frische der Mitglieder, aktuelle Spionageberichte); Allianz-Admins passen die Zielwerte in der Verwaltung an.',
        en: 'Freshness score: shows from 0 to 100 how up to date your own pages are in the hub – with the sync hints and for all members under alliance progress. Plus alliance goals on the overview and under alliance progress (galaxy coverage, complete statistics, member freshness, recent spy reports); alliance admins change the targets under administration.',
      },
      {
        kind: 'new',
        de: 'Statistik: Fehlt bei einem Spieler der Heimatplanet, steht dort „Jetzt einfügen“ statt eines Strichs. Ein Klick öffnet den Schnell-Sync, der Tooltip erklärt, wie du die Spielerinformationen im Spiel kopierst.',
        en: 'Statistics: where the home planet of a player is missing, "Paste now" replaces the dash. A click opens the quick sync, the tooltip explains how to copy the player information in the game.',
      },
      {
        kind: 'new',
        de: 'Farm-Finder, Galaxie und Statistik zeigen, von wie vielen Allianzmitgliedern ihre Daten stammen („Du nutzt Daten, die 6 andere Mitglieder eingefügt haben“). Die Namen stehen im Tooltip – nur von denen, die in ihrem Konto zeigen, wer synchronisiert hat.',
        en: 'The farm finder, the galaxy and the statistics show how many alliance members their data comes from ("You use data that 6 other members pasted"). The names are in the tooltip – only of those who show in their account who synced.',
      },
      {
        kind: 'new',
        de: 'Nach dem Speichern zeigt der Sync, was er gebracht hat: z. B. „14 Galaxie-Systeme aktualisiert, vorher im Schnitt 5 d alt“, „3 Ziele erstmals ausspioniert“, „Als Erstes eingefügt: Statistik-Update von 18:00“ oder „Imperium aktualisiert, vorher 2 d alt“.',
        en: 'After saving, a sync shows what it brought: e.g. "14 galaxy systems updated, 5 d old on average before", "3 targets spied for the first time", "Pasted first: statistics update of 18:00" or "Empire updated, 2 d old before".',
      },
      {
        kind: 'new',
        de: 'Farm-Finder, Angriffs-Assistent, Fleetsave und Bauen weisen darauf hin, wenn sie mit alten Daten von dir rechnen (z. B. „Imperium ist 2 d alt“). Ein Klick auf „Jetzt einfügen“ öffnet den Schnell-Sync direkt über der Seite – jetzt auch am Computer.',
        en: 'The farm finder, the attack assistant, the fleetsave planner and Build point out when they calculate with old data of yours (e.g. "Empire is 2 d old"). "Paste now" opens the quick sync right over the page – now also on the computer.',
      },
      {
        kind: 'fix',
        de: 'Auto-Plan: „Produktion drosseln“ probiert die Einstellungen des Spiels (0 bis 100 % in 10-%-Schritten) statt 25-%-Schritten, die sich im Spiel teils gar nicht einstellen lassen.',
        en: 'Auto plan: "Throttle production" tries the settings of the game (0 to 100 % in 10 % steps) instead of 25 % steps, some of which cannot be set in the game.',
      },
      {
        kind: 'new',
        de: 'Auto-Plan in der Bauliste: Gib Ziele für einen Planeten an – auch für einen neuen, der bei 0 startet – und der Hub berechnet in deinem Browser die schnellste Reihenfolge samt Minen, Kraftwerken und Speichern. Du siehst, wie viel schneller der Plan ist und wann jedes Ziel fertig wird, und übernimmst ihn mit einem Klick.',
        en: 'Auto plan in the build order: set targets for a planet – even a new one that starts at 0 – and the hub works out the fastest order in your browser, mines, power plants and storages included. You see how much faster the plan is and when each target is reached, and take it over in one click.',
      },
    ],
  },
  {
    date: '2026-11-17',
    items: [
      {
        kind: 'fix',
        de: 'Schritte in der Bauliste lassen sich wieder verschieben; sie sprangen nach dem Verschieben an ihren alten Platz zurück.',
        en: 'Steps of the build order can be moved again; they jumped back to their old place after a move.',
      },
      {
        kind: 'fix',
        de: 'Geplante Kolonien ohne Kolonisierung zählen in der Bauliste nicht mehr als vorhandene Planeten und blockieren keine Kolonisierung mehr. Solche Planeten sind mit „noch nicht kolonisiert“ markiert; leere Platzhalter werden nicht mehr mitgerechnet.',
        en: 'Planned colonies without a colonization no longer count as existing planets in the build order and no longer block a colonization. Such planets are marked "not colonized yet"; empty placeholders are no longer counted.',
      },
      {
        kind: 'fix',
        de: 'Änderungen an der Bauliste von mehreren Stellen (Browser, Skripte) überschreiben sich nicht mehr gegenseitig. Wurde die Bauliste inzwischen woanders geändert, wird deine Änderung auf den neuen Stand angewendet oder die Bauliste mit einem Hinweis neu geladen.',
        en: 'Changes to the build order from several places (browser, scripts) no longer overwrite each other. If the build order was changed elsewhere in the meantime, your change is applied to the new state, or the build order is reloaded with a note.',
      },
      {
        kind: 'new',
        de: 'Kolonisieren: Auch Systeme, die noch niemand in der Galaxie eingefügt hat, werden vorgeschlagen, sobald dort ein Planet bekannt ist (z. B. Heimatplaneten aus der Spielerinfo). Sie sind als „ungesehen“ markiert, weil ihre freien Plätze nicht sicher sind. Das Profil Fleeter bevorzugt jetzt deutlich punktestarke Systeme.',
        en: 'Colonize: systems nobody has pasted from the galaxy yet are suggested too as soon as a planet there is known (e.g. home planets from the player info). They are marked "unseen" as their free slots are not certain. The fleeter profile now clearly prefers systems with many points.',
      },
      {
        kind: 'new',
        de: 'Kolonisieren: Den Umkreis kannst du jetzt frei in Systemen eingeben statt aus festen Werten zu wählen. Neu ist der Filter „Abstand zu meinen Planeten“ (von–bis Systeme), z. B. 61 bis 71, um Kolonien in etwa 66 Systemen Abstand zu finden; der Abstand steht auch als Spalte in der Liste.',
        en: 'Colonize: you can now type any range in systems instead of picking fixed values. The new filter "distance to my planets" (from–to systems), e.g. 61 to 71, finds colonies about 66 systems apart; the distance is also a column in the list.',
      },
      {
        kind: 'new',
        de: 'Raid-Risiko: Spieler, die dich ausspioniert oder angegriffen haben, ohne dass ein Spionagebericht ihre Flotte zeigt, werden jetzt mit der Flotte aus ihren Kampfberichten berechnet. Wer gar keine bekannte Flotte hat, steht als „nicht berechnet“ darunter, statt einfach zu fehlen.',
        en: 'Raid risk: players who spied on or attacked you without a spy report of their fleet are now calculated with the fleet from their battle reports. Those with no known fleet at all are listed as "not calculated" instead of missing.',
      },
      {
        kind: 'fix',
        de: 'Wer bedroht mich: Die Flugzeit nutzt ohne Spionagebericht die Flotte aus Kampfberichten und sonst je nach Flottenpunkten einen Kleinen Transporter statt immer ein Schlachtschiff; unbekannte Antriebe werden mit deinen geschätzt.',
        en: 'Who threatens me: without a spy report the flight time uses the fleet from battle reports, else a small cargo or battleship depending on fleet points instead of always a battleship; unknown drives are estimated with yours.',
      },
      {
        kind: 'fix',
        de: 'Allianz-Flotte: Unter „Schiffe“ zählen jetzt auch die Schiffe, die beim Einfügen der Imperium-Seite gerade unterwegs waren, nicht nur die auf Planeten und Monden.',
        en: 'Alliance fleet: "Ships" now also counts the ships that were in flight when the empire page was pasted, not only those on planets and moons.',
      },
      {
        kind: 'new',
        de: 'Bauliste: Bei „Rohstoffe davor/danach“ steht jetzt auch die Energie: wie viel beim Start des Schritts übrig ist und wie viel, wenn er fertig ist. Fehlt Energie, ist der Wert rot.',
        en: 'Build order: "Resources before/after" now also shows the energy: how much is left when the step starts and once it is finished. Missing energy is shown in red.',
      },
      {
        kind: 'fix',
        de: 'Bauliste: Eine geplante Kolonie startet wieder mit den Startrohstoffen des Universums statt mit den Rohstoffen des Hauptplaneten. Dadurch stimmen auch ihre Rohstoffe davor/danach.',
        en: 'Build order: a planned colony starts with the universe’s start resources again instead of the home planet’s resources, so its resources before/after are right too.',
      },
      {
        kind: 'fix',
        de: 'Bauliste: Ein Transport zu einer neuen Kolonie startet erst, wenn die Kolonisierung gelandet ist, statt schon vorher wie im Spiel unmöglich.',
        en: 'Build order: a transport to a new colony now leaves only once the colonization has landed, instead of earlier, which the game does not allow.',
      },
      {
        kind: 'new',
        de: 'Bauliste: Ein Energie/Produktion-Schritt zeigt, wie viel Metall, Kristall und Deuterium der Planet davor und danach pro Stunde produziert und wie viel Energie übrig bleibt.',
        en: 'Build order: an energy/production step shows how much metal, crystal and deuterium the planet produces per hour before and after it, and how much energy is left over.',
      },
      {
        kind: 'new',
        de: 'Bauliste: Neuer Schritt „Energie/Produktion“. Damit stellst du Metall, Kristall und Deuterium auf 100 % bis 0 %, z. B. Metall herunter, wenn nach einem Ausbau die Energie nicht reicht. Ab diesem Schritt rechnet die Bauliste mit der neuen Produktion.',
        en: 'Build order: new step "Energy/production". It sets metal, crystal and deuterium to 100 % down to 0 %, e.g. metal turned down when the energy is short after an upgrade. From that step on the build order counts with the new production.',
      },
      {
        kind: 'new',
        de: 'Bauliste: Beim Kolonisieren lässt sich das Tempo jetzt selbst wählen. „Automatisch“ nimmt wie bisher das langsamste Tempo, mit dem das Schiff pünktlich zur Astrophysik ankommt; mit einem festen Tempo fliegt es später los und landet trotzdem kurz nach der Forschung.',
        en: 'Build order: you can now choose the speed of a colonization. "Automatic" still picks the slowest speed that arrives in time for astrophysics; with a fixed speed the ship leaves later and still lands right after the research.',
      },
      {
        kind: 'fix',
        de: 'Aktivitätsmuster: Bei Spielern, die sehr oft synchronisieren, zeigt das Diagramm nur noch eine Sync-Markierung pro halbe Stunde, statt die ganze Achse zu füllen.',
        en: 'Activity pattern: for players who sync very often, the chart now shows only one sync mark per half hour instead of filling the whole axis.',
      },
    ],
  },
  {
    date: '2026-11-16',
    items: [
      {
        kind: 'fix',
        de: 'Bauliste: Fügst du ein Gebäude oder eine Forschung hinzu, die du inzwischen ohne Bauliste ausgebaut hast, kommt die nächste Stufe laut Imperium dazu statt einer schon erledigten.',
        en: 'Build order: adding a building or research you have since upgraded without the build order adds the next level by the empire instead of one that is already done.',
      },
      {
        kind: 'fix',
        de: 'Bauliste: Geplante Planeten und Kolonien starten mit den Start-Rohstoffen aus den Universumseinstellungen (oder vom Heimatplaneten, solange der noch die Startwerte zeigt) – nicht mehr pauschal mit 500/500.',
        en: 'Build order: planned planets and colonies now begin with the start resources from the universe settings (or from the homeworld while it still shows those values), not always with 500/500.',
      },
      {
        kind: 'fix',
        de: 'Bauliste: Kolonisieren vor der nötigen Astrophysik ist kein Fehler mehr, wenn die Astrophysik später in der Liste folgt. Das Kolonieschiff fliegt dann langsamer los (Tempo steht am Schritt) und landet kurz nach der Forschung.',
        en: 'Build order: colonizing before the needed astrophysics is no longer an error when the astrophysics follows later in the list. The colony ship then flies slower (speed shown on the step) and lands shortly after the research.',
      },
      {
        kind: 'fix',
        de: 'Bauliste: Transporte und Kolonisierungen fliegen erst los, wenn die Werft ihre Schiffe fertig gebaut hat.',
        en: 'Build order: transports and colonizations only leave once the shipyard has finished building their ships.',
      },
      {
        kind: 'new',
        de: 'Bauliste: Beim Transport wählst du je Rohstoff, ob die Flotte alles mitnimmt, was beim Abflug da ist (Metall, Kristall, Deuterium einzeln). Die übrigen Rohstoffe haben feste Mengen. Lange Erklärungen stehen jetzt im (i)-Tooltip.',
        en: 'Build order: for transports you choose per resource whether the fleet takes everything that is there at the departure (metal, crystal, deuterium separately). The other resources have fixed amounts. Long explanations are now in the (i) tooltip.',
      },
      {
        kind: 'new',
        de: 'Bauliste: Schritte für Schiffe, Verteidigung und Transporte lassen sich bearbeiten (Stift-Symbol am Schritt): Typ und Anzahl, beim Transport Ziel, Auftrag, Schiffe, Rohstoffe, Tempo und Zeitpunkt.',
        en: 'Build order: ship, defense and transport steps can be edited (pencil icon on the step): type and amount, for transports target, mission, ships, resources, speed and time.',
      },
      {
        kind: 'new',
        de: 'Bauliste: Unter jedem geplanten Schritt steht, wie viele Rohstoffe beim Start auf dem Planeten sind – davor und danach. Bei Transporten zählt die Ladung samt Treibstoff.',
        en: 'Build order: every planned step shows the resources on the planet when it starts, before and after. For transports, cargo and fuel count.',
      },
      {
        kind: 'fix',
        de: 'Statistik: Hat sich ein Spieler umbenannt, übernimmt der Hub den neuen Namen jetzt auch aus einer als Text eingefügten Statistik. Bisher blieb der alte Name stehen, bis jemand synchronisierte.',
        en: 'Statistics: when a player renamed, the hub now takes the new name from statistics pasted as text, too. Until now the old name stayed until someone synced.',
      },
      {
        kind: 'fix',
        de: 'Bauliste: Schritte für Schiffe, Verteidigung und Forschung bleiben erledigt, auch wenn die Schiffe wegfliegen oder der Hub die Forschungsstufe kurz nicht kennt. Sie wurden sonst ein zweites Mal angeboten.',
        en: 'Build order: steps for ships, defense and research stay done, even when the ships fly away or the hub briefly does not know the research level. They were offered a second time otherwise.',
      },
      {
        kind: 'new',
        de: 'Sync: Die Seiten Schiffswerft und Verteidigung werden jetzt gelesen. Stückzahlen und die Werft-Warteschlange eines Planeten sind damit sofort aktuell, nicht erst nach dem nächsten Imperium.',
        en: 'Sync: the shipyard and defense pages are now read. Unit counts and the shipyard queue of a planet are up to date right away, not only after the next empire page.',
      },
      {
        kind: 'new',
        de: 'API-Tokens: Beim Erstellen wählst du jetzt „Lesen“ oder „Lesen + Schreiben“. Nur Tokens mit Schreibrecht dürfen deine Bauliste ändern; bestehende Tokens sind nur zum Lesen.',
        en: 'API tokens: when creating one you now choose "Read" or "Read + write". Only tokens with write access may change your build order; existing tokens are read-only.',
      },
      {
        kind: 'fix',
        de: 'Statistik: Ein umbenannter Spieler steht nicht mehr doppelt in der Liste, wenn die Statistik als Text eingefügt wurde. Bereits entstandene Doppelte verschwinden mit dem nächsten Statistik-Sync von selbst.',
        en: 'Statistics: a renamed player is no longer listed twice when the statistics were pasted as text. Doubles that already exist disappear by themselves with the next statistics sync.',
      },
      {
        kind: 'fix',
        de: 'Bauliste: Geplante Planeten starten jetzt mit 500 Metall und 500 Kristall wie im Spiel, nicht mehr mit 5.000 und 1.500. Universen mit anderen Startwerten tragen sie in ihren Einstellungen ein.',
        en: 'Build order: planned planets now start with 500 metal and 500 crystal as in the game, no longer with 5,000 and 1,500. Universes with other start values set them in their settings.',
      },
      {
        kind: 'fix',
        de: 'Schiffe und Verteidigung aus der Werft-Warteschlange zählen nach dem Fertigbau sofort als gebaut. Bisher fehlten sie bis zum nächsten Imperium-Sync, und der Bauschritt dafür galt wieder als offen.',
        en: 'Ships and defense from the shipyard queue count as built as soon as they are finished. Until now they were missing until the next empire sync, and their build order step counted as open again.',
      },
      {
        kind: 'new',
        de: 'Bauliste: Planeten, die es noch nicht gibt (z. B. die nächste Kolonie), lassen sich von Hand anlegen und vorplanen. Mit Koordinaten wird die Liste von selbst zugeordnet, sobald der Planet synchronisiert ist.',
        en: 'Build order: planets that do not exist yet (e.g. the next colony) can be added by hand and planned ahead. With coordinates the list is assigned by itself once the planet is synced.',
      },
      {
        kind: 'new',
        de: 'Bauliste: Transporte als Schritt (Transport, Stationieren, Kolonisieren) mit Schiffen, Tempo, Menge und optionalem Abflug oder Ankunft. Flugzeit, Treibstoff und Laderaum werden berechnet, die Rohstoffe landen zur Ankunft auf dem Ziel; eine Kolonie beginnt mit der Ankunft des Kolonieschiffs.',
        en: 'Build order: transports as a step (transport, deploy, colonize) with ships, speed, amount and an optional departure or arrival. Flight time, fuel and cargo space are calculated, the resources land on the target at the arrival; a colony begins when the colony ship arrives.',
      },
      {
        kind: 'new',
        de: 'API-Token dürfen jetzt die eigene Bauliste schreiben, damit Skripte oder KI-Assistenten für dich planen können. Alles andere bleibt nur lesbar.',
        en: 'API tokens may now write your own build order, so scripts or AI assistants can plan for you. Everything else stays read-only.',
      },
    ],
  },
  {
    date: '2026-11-15',
    items: [
      {
        kind: 'new',
        de: 'pr0game-Tools: Der Kampfsimulator simuliert kleine Kämpfe automatisch so oft, bis das Verlustrisiko feststeht, statt bei jedem Lauf einen anderen Wert zu zeigen. Ist ein Risiko noch ungenau, steht die Spanne dabei (z. B. „4 % ±2“).',
        en: 'pr0game tools: the battle simulator repeats small battles automatically until the loss risk is steady instead of showing a different value on every run. A risk that is still inexact shows its range (e.g. “4 % ±2”).',
      },
      {
        kind: 'new',
        de: 'Aktivitätsmuster: Gemeldete Online- und Offlinezeiten zeigen nur noch die letzten drei, der Rest ist über „Alle anzeigen“ erreichbar.',
        en: 'Activity pattern: reported online and offline times show only the latest three; the rest is behind “Show all”.',
      },
      {
        kind: 'new',
        de: 'Bauliste: Läuft ein Speicher voll, während ein Schritt auf Rohstoffe wartet, zeigt der Schritt seit wann und wie viel Produktion dabei verloren geht. So sieht man, wo ein größerer Speicher Zeit spart.',
        en: 'Build order: when a storage runs full while a step waits for resources, the step shows since when and how much production is lost. This shows where a bigger storage saves time.',
      },
      {
        kind: 'fix',
        de: 'Ein Link auf ein Universum, das es nicht gibt (oder in dem du in keiner Allianz bist), zeigt jetzt eine klare Seite mit deinen Universen.',
        en: 'A link to a universe that does not exist (or where you are in no alliance) now shows a clear page with your universes.',
      },
      {
        kind: 'fix',
        de: 'Raid-Statistik: Raketenangriffe ohne Zeit im Bericht zeigen wieder ein Datum (wann sie synchronisiert wurden).',
        en: 'Raid statistics: missile attacks without a time in the report show a date again (when they were synced).',
      },
      {
        kind: 'fix',
        de: 'Ohne Verbindung zum Hub erscheint jetzt eine verständliche Meldung statt „Failed to fetch“.',
        en: 'Without a connection to the hub you now get a clear message instead of "Failed to fetch".',
      },
      {
        kind: 'fix',
        de: 'Admin: Eine Zugangsanfrage mit dem Benutzernamen eines Mitglieds ohne Konto ist jetzt diesem Mitglied vorausgewählt; bei einem anderen Mitglied sagt die Meldung, wem sie gehört.',
        en: 'Admin: an access request with the username of a member without an account now has that member preselected; for another member the message says whose it is.',
      },
      {
        kind: 'fix',
        de: 'Ruhezeiten: zurückgehaltene Benachrichtigungen gehen nicht mehr verloren, wenn der Versand danach fehlschlägt, und landen nie bei einem anderen Mitglied, das denselben Browser nutzt.',
        en: 'Quiet hours: held notifications are no longer lost when sending them fails afterwards, and never reach another member using the same browser.',
      },
      {
        kind: 'fix',
        de: 'Sync: Eine vor „Sammeln“ gewählte Statistik-Kategorie (und das Galaxie-System) bleibt für die gesammelte Seite erhalten und muss in der Liste nicht erneut gewählt werden.',
        en: 'Sync: a statistics category (and galaxy system) chosen before “Collect” is kept for the collected page and need not be picked again in the list.',
      },
    ],
  },
  {
    date: '2026-11-14',
    items: [
      {
        kind: 'new',
        de: 'Bauliste: Gebäude, Forschungen, Schiffe und Verteidigung lassen sich jetzt von Hand hinzufügen – mehrere Stufen auf einmal und an beliebiger Position. Das geht auch ohne pr0plan-Import, dann startet die Liste beim aktuellen Stand.',
        en: 'Build order: add buildings, research, ships and defense by hand – several levels at once and at any position. This also works without a pr0plan import; the list then starts from your current levels.',
      },
      {
        kind: 'fix',
        de: 'Kommentare bei Spielern, Planeten und Plänen werden wieder angezeigt, auch das Eingabefeld.',
        en: 'Comments on players, planets and plans show again, including the input box.',
      },
      {
        kind: 'fix',
        de: 'Übersicht: laufende Bauten, Forschung und Werft gehen beim Sync nicht mehr verloren (das Planetenbild steht im Spiel in einem eigenen Block).',
        en: 'Overview: running builds, research and the shipyard are no longer dropped on sync (the planet picture is its own block in the game).',
      },
    ],
  },
  {
    date: '2026-11-13',
    items: [
      {
        kind: 'new',
        de: 'Spielerinformationen aus dem Spiel (das Popup) einfügen: der Hub übernimmt den Heimatplaneten. Im Popup die Tabelle markieren – Strg+A kopiert die Seite dahinter.',
        en: 'Paste a player profile from the game (the popup): the hub takes the home planet. Select the table in the popup – Ctrl+A copies the page behind it.',
      },
      {
        kind: 'fix',
        de: 'Lange Info-Hinweise auf dem Handy werden nicht mehr oben abgeschnitten, man kann darin scrollen. Unter Bauen & Forschen, Übersicht und Raidplaner erklärt der Hinweis nur den offenen Tab.',
        en: 'Long info hints on the phone are no longer cut off at the top; you can scroll them. On Build & Research, Overview and the Raid planner the hint explains only the open tab.',
      },
      {
        kind: 'fix',
        de: 'Namen mit Umlauten werden in der Online-Liste wieder korrekt angezeigt.',
        en: 'Names with umlauts are shown correctly in the online list.',
      },
      {
        kind: 'new',
        de: 'Anzeigename im Konto: so sehen dich die anderen im Hub (Online-Liste, Kommentare). Benutzername und Ingame-Name bleiben getrennt.',
        en: 'Display name on the account: how others see you in the hub (online list, comments). Username and in-game name stay separate.',
      },
      {
        kind: 'fix',
        de: 'Zugang anfragen: Ein Benutzername, der nur einem Platzhalter-Mitglied ohne Konto gehört, wird nicht mehr als vergeben abgewiesen.',
        en: 'Request access: a username that only belongs to a placeholder member without an account is no longer rejected as taken.',
      },
    ],
  },
  {
    date: '2026-11-12',
    items: [
      {
        kind: 'new',
        de: 'Statistik: Kategorie „Units“ (Universum 8+) einlesen und anzeigen wie Flotte oder Verteidigung.',
        en: 'Statistics: paste and view the Units category (universe 8+) like fleet or defense.',
      },
      {
        kind: 'new',
        de: 'Neuigkeiten: Zweiter Tab „Über den Hub“ mit den Mehrwerten für eure Allianz auf einen Blick.',
        en: "What's new: second tab \"About the hub\" with the benefits for your alliance at a glance.",
      },
      {
        kind: 'new',
        de: '„Über den Hub“ ist ohne Login unter /about erreichbar; auf der Anmeldeseite gibt es dazu einen Link.',
        en: '“About the hub” is available without logging in at /about; the login page links to it.',
      },
    ],
  },
  {
    date: '2026-11-10',
    items: [
      {
        kind: 'new',
        de: 'Admins können die Startressourcen neuer Planeten pro Universum eintragen (Standard 5.000 Metall, 1.500 Kristall). Die Bauliste vor dem Start rechnet damit.',
        en: 'Admins can set the start resources of new planets per universe (default 5,000 metal, 1,500 crystal). The build order before the start uses them.',
      },
      {
        kind: 'new',
        de: 'Universum vor dem Start: Du kannst deine pr0plan-Bauliste schon importieren und dir den Zeitplan ab dem Start anzeigen lassen. Nach dem ersten Sync ordnest du die Planeten der Liste deinen echten Planeten zu. Im Menü steht bis zum Start nur, was schon geht; Synchronisieren zeigt, wann das Universum startet.',
        en: 'Universe before its start: you can already import your pr0plan build order and see its timeline from the start. After your first sync you assign the planets of the list to your real planets. Until the start the menu shows only what already works; Sync tells you when the universe starts.',
      },
      {
        kind: 'new',
        de: 'Galaxie-Browser: Die Balken über den Systemen zeigen auf Wunsch statt der Anzahl Planeten die Summe der Gesamtpunkte der Spieler im System. Umschalten mit „Planeten“ / „Punkte“ über der Leiste.',
        en: 'Galaxy browser: the bars above the systems can show the summed total points of the players in the system instead of the number of planets. Switch with "Planets" / "Points" above the bar.',
      },
      {
        kind: 'new',
        de: 'Kolo-Save: Hat ein Admin das Planetenmaximum des Universums eingetragen, sagt der Fleetsave-Planer klar, ob du mit deiner Astrophysik-Stufe am Maximum bist (die Flotte kommt zurück) oder darunter (es würde eine Kolonie gegründet). Angeboten wird der Kolo-Save in beiden Fällen.',
        en: 'Colony save: once an admin entered the planet limit of the universe, the fleet save planner says clearly whether you are at the limit with your astrophysics level (the fleet comes back) or below it (a colony would be founded). The colony save is offered in both cases.',
      },
      {
        kind: 'fix',
        de: 'Kleinigkeiten: Der Kolonisationsplaner schreibt „inaktiv“ aus, die Fleetsave-Vorlagen „Nacht“ und „Arbeit“ folgen deiner Sprache, und eine ausgeblendete „Erste Schritte“-Liste lässt sich auf der Synchronisieren-Seite wieder einblenden.',
        en: 'Small things: the colonization planner spells out "inactive", the fleet save presets "Night" and "Work" follow your language, and a hidden "first steps" list can be shown again on the sync page.',
      },
      {
        kind: 'fix',
        de: 'Handy-Ansicht: Verpasste Fleetsave-Abflüge, das Kampf-Badge im TF-Finder, das Allianzkürzel im Farm-Finder und die Inaktivität in der Spionage-Priorität stehen jetzt auch auf den Karten.',
        en: 'Mobile view: missed fleet save departures, the battle badge in the debris finder, the alliance tag in the farm finder and the inactivity in the spy priority now show on the cards too.',
      },
      {
        kind: 'fix',
        de: 'Fleetsave-Planer, Angriffsassistent, Allianz-Gesundheit und Mondchancen zeigen beim Laden einen Platzhalter statt einer leeren Seite. Die Mondchancen merken sich Zeitraum und Filter und sagen, wenn der Filter alle Kämpfe ausblendet.',
        en: 'Fleet save planner, attack assistant, alliance health and moon chances show a placeholder while loading instead of an empty page. The moon chances remember period and filter and say when the filter hides every battle.',
      },
      {
        kind: 'fix',
        de: 'Allianz-Gesundheit: Eine alte Imperium-Seite heißt jetzt „Imperium veraltet“; „kein Imperium“ steht nur noch, wenn nie eine eingefügt wurde.',
        en: 'Alliance health: an old empire page is now called "empire outdated"; "no empire" only shows when none was ever pasted.',
      },
      {
        kind: 'fix',
        de: 'Verteidigungsberater: Der Status eines Angreifers (inaktiv, Urlaub …) erscheint als Badge wie auf den anderen Seiten.',
        en: 'Defense advisor: an attacker\'s status (inactive, vacation …) shows as a badge like on the other pages.',
      },
      {
        kind: 'new',
        de: 'Fleetsave-Vorschläge: Die ersten Zeilen zeigen jetzt verschiedene Ziele und Missionen statt desselben Ziels mit mehreren Geschwindigkeiten. Beim Kolo-Save steht die Warnung (unter dem Planetenmaximum wird kolonisiert) sichtbar unter den Vorschlägen.',
        en: 'Fleet save suggestions: the first rows now show different targets and missions instead of one target at several speeds. For a colony save the warning (below the planet limit it founds a colony) is visible under the suggestions.',
      },
      {
        kind: 'fix',
        de: 'Farm-Finder und Verteidigungsberater: Risiko, Aktionen und Gewinn rutschen auf kleineren Bildschirmen nicht mehr aus dem sichtbaren Bereich (Schiffe und Treibstoff teilen sich eine Spalte, der Gewinn steht direkt beim Angreifer).',
        en: 'Farm finder and defense advisor: risk, actions and profit no longer slide out of view on smaller screens (ships and fuel share a column, the profit sits next to the attacker).',
      },
      {
        kind: 'fix',
        de: 'Farm-Finder: Ein in einem anderen Universum gewählter Startplanet führt nicht mehr zu leeren Flugzeiten; es zählt dann wieder der nächste eigene Planet.',
        en: 'Farm finder: a start planet chosen in another universe no longer leaves the flight times empty; the nearest own planet counts again.',
      },
      {
        kind: 'fix',
        de: 'Upgrade-Berater: Ein in die Bauliste gelegter Schritt bleibt als „in der Bauliste“ markiert, auch wenn die Seite im Hintergrund neu lädt.',
        en: 'Upgrade advisor: a step put into the build order stays marked as added when the page reloads in the background.',
      },
      {
        kind: 'fix',
        de: 'Upgrade-Berater: Mit einer Mine oder Forschung in der Bauschleife wurden die Erträge des Planeten zu niedrig geschätzt.',
        en: 'Upgrade advisor: with a mine or research in the queue the gains of that planet were estimated too low.',
      },
      {
        kind: 'fix',
        de: 'CSV-Export: Namen, die wie eine Formel beginnen (z. B. mit „=“), bekommen ein Hochkomma vorangestellt, damit eine Tabellenkalkulation sie nicht ausführt.',
        en: 'CSV export: names that start like a formula (e.g. with "=") get a leading apostrophe so a spreadsheet does not run them.',
      },
      {
        kind: 'fix',
        de: 'Verteidigungsberater: Wechselst du während der Berechnung den Planeten, erscheint nicht mehr das Ergebnis des alten. Bei Angriffen im Anflug steht die Zeit bis zum Eintreffen statt „gerade eben“.',
        en: 'Defense advisor: changing the planet during the calculation no longer shows the old planet\'s result. Attacks on their way show the time until they land instead of "just now".',
      },
      {
        kind: 'fix',
        de: 'Angriffsassistent: Der Link in den Kampfsimulator enthält jetzt auch eine aus dem Spionagebericht geschätzte Angreiferflotte, und Simulator-Link wie Fleetsave-Vorschläge rechnen ohne die Schiffe, die den Planeten seit der Imperiumsseite verlassen haben.',
        en: 'Attack assistant: the link into the battle simulator now carries an attacker fleet estimated from the spy report too, and both the simulator link and the fleet save suggestions leave out the ships that left the planet since the empire page.',
      },
    ],
  },
  {
    date: '2026-11-09',
    items: [
      {
        kind: 'fix',
        de: 'Angriffsassistent: Bei Rohstoffen ohne Beute steht kein rotes „−0“ mehr.',
        en: 'Attack assistant: resources without loot no longer show a red "−0".',
      },
      {
        kind: 'fix',
        de: 'Allianz-Gesundheit: Auf dem Handy steht hinter dem Wachstum auch auf Englisch die richtige Einheit.',
        en: 'Alliance health: on mobile the unit behind the growth is now correct in English too.',
      },
      {
        kind: 'fix',
        de: 'Kolonisationsplaner: Ein geleertes Feld „höchstens Mitglieder“ filtert nicht mehr wie eine 0.',
        en: 'Colonization planner: an emptied "at most members" field no longer filters like a 0.',
      },
      {
        kind: 'fix',
        de: 'Farm-Finder: Wer von der Spionage-Priorität über den TF-Finder zu den Zielen wechselte, sah weiter die Berichte der letzten 30 Tage statt des gewählten Zeitraums.',
        en: 'Farm finder: switching from the spy priority by way of the debris finder to the targets kept showing the reports of the last 30 days instead of the chosen period.',
      },
      {
        kind: 'fix',
        de: 'Admin-Panel: Der Abschnitt „Parser-Proben“ zeigt wieder seine Texte statt interner Schlüssel.',
        en: 'Admin panel: the "Parser samples" section shows its texts again instead of internal keys.',
      },
      {
        kind: 'new',
        de: 'Kleine Ergänzungen: Im Imperium tragen gefährdete Planeten ein Schwert, sobald du das Raid-Risiko berechnet hast. Der Fleetsave-Planer markiert Flüge zu eigenen Planeten, die eine feindliche Phalanx sieht. Unter „Wer bedroht mich“ öffnet ein Angriff im Anflug den Angriffsassistenten und ein Zielplanet den Verteidigungsberater. Der CSV-Download der Übersicht übernimmt deine Filter (Name, Allianz, Inaktive, Urlaub, Punkte, Galaxie).',
        en: 'Small additions: in the empire, planets at risk carry a sword once you calculated the raid risk. The fleet save planner marks flights to own planets a hostile phalanx sees. Under "Who threatens me" an attack on its way opens the attack assistant and a target planet the defense advisor. The CSV download of the overview follows your filters (name, alliance, inactive, vacation, points, galaxy).',
      },
      {
        kind: 'new',
        de: 'Wer bedroht mich: Die Seite Fremdspionage beginnt jetzt mit deiner persönlichen Rangliste der Spieler, die dich ausspioniert oder angegriffen haben oder gerade im Anflug sind – mit der Entwicklung ihrer Flottenpunkte, ihrem nächsten Planeten samt Flugzeit und den Uhrzeiten, zu denen sie üblicherweise kommen. Die Spionagen auf die ganze Allianz stehen im Tab „Allianz“.',
        en: 'Who threatens me: the hostile espionage page now starts with your personal ranking of the players who spied on or attacked you or are on their way – with the trend of their fleet points, their nearest planet with the flight time and the hours they usually come at. Espionage on the whole alliance is in the "Alliance" tab.',
      },
      {
        kind: 'new',
        de: 'Benachrichtigungen mit Regeln (Konto): Ruhezeiten pro Gerät und für deinen Discord-Webhook – was zurückgehalten wurde, kommt am Ende der Ruhezeit, Angriffe auf dich, Starttermine und Flottenankünfte auf Wunsch sofort. Dazu: Spionage nicht als Angriff melden, Kommentare nur bei Erwähnung und volle Lager nur für ausgewählte Planeten. Allianz-Admins können Spionage auch im Discord-Kanal ausblenden.',
        en: 'Notifications with rules (Account): quiet hours per device and for your Discord webhook – what was held back arrives when they end; attacks on you, launch times and fleet arrivals come at once if you like. Also: do not report espionage as an attack, comments only when you are mentioned, and full storages only for chosen planets. Alliance admins can hide espionage in the Discord channel too.',
      },
    ],
  },
  {
    date: '2026-11-07',
    items: [
      {
        kind: 'new',
        de: 'Fleetsave: Deine Vorlagen für Offline-Zeiten werden jetzt in deinem Konto gespeichert und sind auf jedem Gerät gleich. Vorlagen, die bisher nur auf einem Gerät lagen, werden beim nächsten Besuch übernommen.',
        en: 'Fleet save: your offline window presets are now stored with your account and are the same on every device. Presets that were kept on one device so far are taken over on your next visit.',
      },
      {
        kind: 'fix',
        de: 'Bauen und Forschen: Die Planetenauswahl ragt auf dem Handy nicht mehr über den Bildschirmrand hinaus.',
        en: 'Build and research: the planet selection no longer runs past the screen edge on phones.',
      },
      {
        kind: 'fix',
        de: 'Farm-Finder: Der Tab Spionage-Priorität zeigt nur noch seinen eigenen Hinweis, nicht zusätzlich den vom Tab Ziele.',
        en: 'Farm finder: the spy priority tab now shows only its own hint, no longer the one of the targets tab as well.',
      },
      {
        kind: 'new',
        de: 'Fleetsave-Planer und Angriffsassistent kennen jetzt den Kolo-Save: Mit maximaler Anzahl an Planeten schickst du die ganze Flotte mit einem Kolonieschiff auf einen freien Platz aus der Galaxieansicht, und sie kommt zurück – mit Abflugzeit, Rückkehr und Deuterium wie bei den anderen Saves.',
        en: 'The fleet save planner and the attack assistant now know the colony save: with the maximum number of planets, send the whole fleet with a colony ship to a free position from the galaxy view, and it comes back – with departure, return and deuterium like the other saves.',
      },
      {
        kind: 'new',
        de: 'Spionage-Priorität, TF-Finder und Kolonisieren haben jetzt eine eigene Tour, die beim ersten Öffnen des Tabs startet (oder über das „?“).',
        en: 'Spy priority, debris finder and colonize now have their own tour, started the first time you open the tab (or from the "?").',
      },
      {
        kind: 'new',
        de: 'Neuer Kolonisierungsplaner als Tab bei Planeten (Allianz): freie Positionen aus der Galaxie, bewertet als Fleeter (gute Abdeckung des Universums, viele Punkte von Zielen in der Nähe) oder Miner (Felder, Temperatur, Positionsbonus) – Positionen mit vielen Mitgliedern in der Nähe rutschen nach hinten. Er zeigt auch, ab welcher Astrophysik-Stufe eine Position besiedelbar ist.',
        en: 'New colonization planner as a tab of the planets page (alliance): free positions from the galaxy, rated as a fleeter (good coverage of the universe, many points of targets nearby) or a miner (fields, temperature, position bonus) – positions with many members nearby move down. It also shows from which astrophysics level a position can be colonized.',
      },
      {
        kind: 'new',
        de: 'Mondchancen: Der Hub merkt sich die Mondchance jedes Kampfberichts und ob ein Mond entstanden ist. In der Battle Hall siehst du je Mitglied, wie viele Monde zu erwarten waren und wie viele entstanden sind, dazu neue Monde an Planeten von Mitgliedern und den Mondzerstörungsrechner mit dem Durchmesser des Mondes.',
        en: 'Moon chances: the hub keeps the moon chance of every battle report and whether a moon was created. In the battle hall you see per member how many moons were to be expected and how many were created, new moons at members\' planets, and the moon destruction calculator with the moon\'s diameter.',
      },
      {
        kind: 'new',
        de: 'Kommentare: Mit @Name erwähnst du ein Mitglied – es bekommt eine Benachrichtigung (Glocke, Push, Discord), auch wenn es in dem Thread noch nichts geschrieben hat. Beim Tippen von @ schlägt der Hub Namen vor, Koordinaten im Text führen direkt in die Galaxie.',
        en: 'Comments: @name mentions a member – they get a notification (bell, push, Discord), even if they never wrote in that thread. Typing @ suggests names, coordinates in the text lead straight to the galaxy.',
      },
      {
        kind: 'new',
        de: 'Neue Mitglieder sehen eine Checkliste „Erste Schritte“: welche Seiten sie zuerst einfügen sollten, wo sie sie im Spiel finden und einen Haken, sobald eine Seite angekommen ist. Allianz-Admins sehen in der Mitgliederliste, wer schon fertig ist.',
        en: 'New members see a "First steps" checklist: which pages to paste first, where to find them in the game and a tick as soon as a page arrived. Alliance admins see in the member list who is done.',
      },
      {
        kind: 'new',
        de: 'Erkennt der Hub eine eingefügte Seite nicht, sagt er jetzt warum – etwa „das ist die Schiffswerft, die liest der Hub noch nicht“ oder „die Seite ist auf Französisch“. Solche Seiten kannst du den Admins anonymisiert als Probe schicken, damit sie den Hub verbessern.',
        en: 'When the hub does not recognize a pasted page, it now says why – e.g. "this is the shipyard, which the hub does not read yet" or "the page is in French". You can send such pages to the admins, anonymized, as a sample so they can improve the hub.',
      },
      {
        kind: 'new',
        de: 'Synchronisieren: mehrere gespeicherte Seiten auf einmal hochladen oder hineinziehen (auch einen ganzen Ordner), oder Seiten nacheinander einfügen und sammeln. Jede Seite bekommt ihre eigene Vorschau, gespeichert wird alles mit einem Klick.',
        en: 'Sync: upload or drop several saved pages at once (a whole folder too), or paste pages one after the other and collect them. Each page gets its own preview, one click saves them all.',
      },
      {
        kind: 'new',
        de: 'Neuer TF-Finder als Tab im Farm-Finder: alle offenen Trümmerfelder mit der Menge jetzt (auch direkt nach einem Kampf eines Mitglieds), nötigen Recyclern, deiner Flugzeit und dem nächsten Mitglied mit genug Recyclern. Trümmerfelder lassen sich zum Abbauen reservieren, unabhängig vom Planeten dort.',
        en: 'New debris finder as a tab of the farm finder: every open debris field with its amount now (also right after a member\'s battle), the recyclers needed, your flight time and the nearest member with enough recyclers. Debris fields can be claimed for recycling, apart from the planet there.',
      },
      {
        kind: 'new',
        de: 'Farm-Finder: neuer Tab „Spionage-Priorität“. Er zeigt, welche Ziele jetzt eine Sonde wert sind – weil ihr Bericht alt ist, seitdem Flotte oder Verteidigung gebaut wurde oder dort gekämpft wurde – und wie viele Sonden du für einen Bericht mit Gebäuden brauchst.',
        en: 'Farm finder: new tab "Spy priority". It shows which targets are worth a probe now – because their report is old, fleet or defense was built since or there was a battle – and how many probes you need for a report with buildings.',
      },
      {
        kind: 'new',
        de: 'Raid-Risiko: Für jeden deiner Planeten und Monde siehst du, wie viel ein Angreifer dort jetzt holen könnte – im Verteidigungsberater und in deinem Imperium. Der Verteidigungsberater rechnet außerdem jeden Angreifer auch mit nur schweren Schiffen, wie Raider es oft machen.',
        en: 'Raid risk: for each of your planets and moons you see how much an attacker could get there right now – in the defense advisor and in your empire. The defense advisor also calculates every attacker with heavy ships only, as raiders often do.',
      },
      {
        kind: 'new',
        de: 'Verteidigungsberater unter Bauen & Forschen: zeigt, wer deinen Planeten angreifen könnte (Spionage, Angriffe, Flotten im Anflug, starke Flotten in der Nähe), was ihm ein Angriff einbringt und welche Verteidigung den Angriff zum Verlustgeschäft macht. Die Einheiten kommen mit einem Klick in die Bauliste.',
        en: 'Defense advisor under Build & research: shows who could attack your planet (spying, attacks, fleets on their way, strong fleets nearby), what an attack would bring them and which defense turns it into a loss. The units go into the build order in one click.',
      },
      {
        kind: 'fix',
        de: 'Fleetsave mit Recyclern kennt jetzt das wöchentliche Löschen der Trümmerfelder (Standard Samstag 02:45, im Admin-Panel einstellbar): Abgebaute Felder zählen nur, wenn seitdem dort gekämpft wurde.',
        en: 'Fleet save with recyclers now knows the weekly cleanup of debris fields (Saturday 02:45 by default, set in the admin panel): harvested fields only count when there was a battle since.',
      },
      {
        kind: 'new',
        de: 'Die Allianz-Gesundheit sieht jetzt jedes Mitglied. Wer seinen Online-Status ausgeblendet hat, dessen letzten Besuch sehen weiterhin nur Admins.',
        en: 'Every member can now see the alliance health. The last visit of members who hide their online status stays visible to admins only.',
      },
      {
        kind: 'new',
        de: 'Export: CSV-Knopf an Übersicht, Statistik, Spionageberichten, Expeditionen und Raids, und alle Daten deiner Allianz als JSON unter Konto. Mit einem API-Token holt sich auch eine Tabellenkalkulation die Daten.',
        en: 'Export: a CSV button on overview, statistics, spy reports, expeditions and raids, and all your alliance\'s data as JSON under Account. With an API token a spreadsheet can fetch the data too.',
      },
      {
        kind: 'new',
        de: 'Allianz-Gesundheit für Allianz-Admins: je Mitglied Wachstum der Woche gegen den Median, letzter Besuch, wann welche Seite eingefügt wurde, Kämpfe, Expeditionen und offene Lieferungen. Wer zurückfällt, kein Imperium mehr einfügt oder nicht mehr vorbeischaut, ist markiert.',
        en: 'Alliance health for alliance admins: per member the growth of the week against the median, last visit, when which page was pasted, battles, expeditions and open deliveries. Members who fall behind, stop pasting their empire page or stay away are flagged.',
      },
      {
        kind: 'new',
        de: 'Upgrade-Berater unter Bauen & Forschen: Minen, Energie und Produktionsforschung sortiert danach, wie schnell sie sich amortisieren (zum Marktkurs der Allianz) – mit einem Klick in die Bauliste. Im Gebäude-Reiter steht der beste nächste Schritt.',
        en: 'Upgrade advisor under Build & research: mines, energy and production research ranked by how fast they pay back (at the alliance\'s market rate) – into the build order in one click. The buildings tab shows the best next step.',
      },
      {
        kind: 'new',
        de: 'Fleetsave mit Recyclern: Flotten mit Recycler bekommen zusätzlich „Abbauen“ zu einem Trümmerfeld und zurück – mit viel feiner abgestuften Flugzeiten.',
        en: 'Fleet save with recyclers: fleets with a recycler also get "Recycle" to a debris field and back – with much finer flight times.',
      },
      {
        kind: 'new',
        de: 'Angriffs-Assistent: Schiffe, die du nach dem letzten Imperium weggeschickt hast, zählen im Kampfergebnis nicht mehr mit. Zeigt die Flottenbewegung keine Schiffe, schätzt der Hub die Angriffsflotte aus dem letzten Spionagebericht des Angreifers.',
        en: 'Attack assistant: ships you sent away after your latest empire page no longer count in the battle result. When the fleet movement shows no ships, the hub estimates the attacking fleet from the attacker\'s latest spy report.',
      },
      {
        kind: 'new',
        de: 'Angriffs-Assistent: „Voraussichtliches Kampfergebnis“ kompakt in zwei Zeilen, und Halteflotten von Mitgliedern, die zum Einschlag auf dem Planeten stehen, kämpfen in der Simulation mit. Weniger Text, besser lesbar auf dem Handy.',
        en: 'Attack assistant: "Expected battle result" in two compact lines, and members\' hold fleets that are on the planet at the impact join the simulation. Less text, easier to read on phones.',
      },
      {
        kind: 'new',
        de: 'Angriffs-Assistent: Ein Klick auf einen Angriff in der Glocke öffnet eine Seite mit Countdown, Simulation „Hält die Verteidigung?“, den Rohstoffen in Gefahr, Fleetsave-Möglichkeiten vor dem Einschlag und den Mitgliedern, die noch rechtzeitig halten können – einladen mit einem Klick.',
        en: 'Attack assistant: a click on an attack in the bell opens a page with a countdown, a "Will it hold?" simulation, the resources at risk, fleet save options before the impact and the members who can still hold in time – invite them in one click.',
      },
      {
        kind: 'new',
        de: 'Fleetsave-Planer: Sag, wann du offline bist, und der Hub schlägt je Planet und Mond einen Flug vor, der genau zu deiner Rückkehr landet – mit Abflugzeit, Tempo und Deuterium. Vorlagen wie „Nacht“ oder „Arbeit“ mit einem Klick.',
        en: 'Fleet save planner: say when you are offline and the hub suggests a flight per planet and moon that lands right when you are back – with departure, speed and deuterium. Presets like "Night" or "Work" in one click.',
      },
      {
        kind: 'new',
        de: 'Feindliche Phalanx: Im Imperium siehst du je Planet, welche Monde anderer Allianzen ihn mit der Sensorphalanx sehen können und seit wann das bekannt ist; Planeten in Reichweite tragen ein Auge. Wird eine neue Phalanx in Reichweite bekannt, meldet sich die Glocke (auch per Push und Discord).',
        en: 'Hostile phalanx: My empire shows per planet which moons of other alliances can watch it with their sensor phalanx and since when that is known; planets in range carry an eye. When a new phalanx in range becomes known, the bell tells you (also by push and Discord).',
      },
      {
        kind: 'fix',
        de: 'Sicherheit: Beim Ändern von Passwort oder Benutzernamen sind nur noch 10 falsche Eingaben des aktuellen Passworts in 15 Minuten möglich, danach wird gesperrt.',
        en: 'Security: when changing the password or username, only 10 wrong entries of the current password are allowed within 15 minutes, then it locks.',
      },
      {
        kind: 'fix',
        de: 'Sicherheit: Die Sperre nach zu vielen falschen Passwörtern lässt sich nicht mehr umgehen, indem viele Anmeldeversuche gleichzeitig geschickt werden.',
        en: 'Security: the lock after too many wrong passwords can no longer be bypassed by sending many login attempts at once.',
      },
      {
        kind: 'new',
        de: 'Der Hub ist schneller: Seiten und Daten werden komprimiert übertragen, beim Start wird nur deine Sprache geladen, und Übersicht, Allianz und Planung laden die Imperien der Mitglieder deutlich schneller.',
        en: 'The hub is faster: pages and data are sent compressed, only your language is loaded at the start, and overview, alliance and planning load the members\' empires much faster.',
      },
      {
        kind: 'fix',
        de: 'Sicherheit: Spieler ohne Konto, die in mehreren Allianzen eingetragen sind, kann nur noch ein Admin aller dieser Allianzen per Einladungslink oder Zugangsanfrage vergeben. So kommt niemand über einen solchen Spieler an die Daten einer fremden Allianz.',
        en: 'Security: players without an account who are in several alliances can only be handed out by invite link or access request by an admin of all those alliances. Nobody gets at another alliance\'s data through such a player.',
      },
    ],
  },
  {
    date: '2026-11-06',
    items: [
      {
        kind: 'new',
        de: 'Admin-Panel: Die Prüfung des Inaktivitäts-Scores zeigt Fehlalarme nach Zeitabstand (12, 24, 72 Stunden) und Score-Höhe, bei Punktezuwächsen deren Größe und Kategorie, und zählt die letzten Tage vor dem Ende eines Universums getrennt.',
        en: 'Admin panel: the inactivity score check shows false alarms by how soon (12, 24, 72 hours) and by score, for points gains their size and category, and counts the last days before a universe ends apart.',
      },
      {
        kind: 'fix',
        de: '„Was soll ich als Nächstes einfügen?“ rechnet nicht mehr mit festen Statistik-Zeiten, sondern lernt aus den eingefügten Updates, wann dein Server aktualisiert. Fehlt einer Kategorie das neueste Update, steht das genau so da.',
        en: '"What should I paste next?" no longer assumes fixed statistics times but learns from the pasted updates when your server updates. When a category lacks the newest update, it says exactly that.',
      },
      {
        kind: 'fix',
        de: '„Was soll ich als Nächstes einfügen?“ kennt die Uhrzeiten der Statistik-Updates deines Servers und verlangt nach der Zeitumstellung kein Update mehr, das es nicht gibt.',
        en: '"What should I paste next?" knows the hours of your server\'s statistics updates and no longer asks for an update that does not exist after the clock change.',
      },
      {
        kind: 'new',
        de: 'Inaktivität genauer: Angriffe, Spionage, Nachrichten und verschickte Flotten zählen als Beweis für Aktivität, kleine Punktezuwächse aus Bauschleifen nicht mehr. Galaxie-Aktivität durch Angriffe anderer macht Farmziele nicht mehr „aktiv“. Der Tooltip zeigt die Gründe. Allianz-Admins können den Score im Admin-Panel an den eigenen Daten prüfen.',
        en: 'More precise inactivity: attacks, espionage, messages and fleets sent away count as proof of activity, small points gains from build queues no longer do. Galaxy activity caused by others attacking no longer makes farm targets "active". The tooltip shows the reasons. Alliance admins can check the score on their own data in the admin panel.',
      },
      {
        kind: 'new',
        de: '„Was soll ich als Nächstes einfügen?“ lässt sich in der Übersicht einklappen und startet auf dem Handy eingeklappt – nur eine Zeile mit einer roten (wichtig) oder gelben (veraltet) Warnung und der Anzahl der Hinweise.',
        en: '"What should I paste next?" folds away in the overview and starts folded on phones – just one line with a red (important) or yellow (outdated) warning and the number of hints.',
      },
      {
        kind: 'new',
        de: 'Farm-Finder (unter Kämpfe & Expos): Welche Ziele lohnen sich jetzt? Der Hub rechnet die Rohstoffe der Spionageberichte bis heute hoch und sortiert nach Beute pro Flugstunde, mit Schiffen, Treibstoff, Flugzeit und Risiko.',
        en: 'Farm finder (under Combat & expeditions): which targets pay off now? The hub projects the resources of the spy reports to today and ranks them by loot per flight hour, with ships, fuel, flight time and risk.',
      },
      {
        kind: 'new',
        de: 'Inaktivität: Übersicht, Spielerdetails und Farm-Finder zeigen, wie sicher ein Spieler inaktiv ist – oft Tage bevor das Spiel ihn markiert.',
        en: 'Inactivity: the overview, player details and the farm finder show how likely a player is inactive – often days before the game flags them.',
      },
      {
        kind: 'new',
        de: 'Suche: Mit Strg+K (Mac: ⌘K), „/“ oder dem Suchfeld im Menü findest du von jeder Seite aus Spieler (auch frühere Namen), Allianzen, Koordinaten und Seiten des Hubs.',
        en: 'Search: with Ctrl+K (Mac: ⌘K), "/" or the search field in the menu you find players (also former names), alliances, coordinates and pages of the hub from every page.',
      },
      {
        kind: 'new',
        de: '„Was soll ich als Nächstes einfügen?“: Die Sync-Seite zeigt, welche deiner Seiten fehlen oder alt sind (Imperium, Statistik, Übersicht, Galaxie, Gebäude, Forschung, Nachrichten, Marktkurs), was damit besser wird und wo du sie im Spiel findest. Das Wichtigste steht kurz auch in der Übersicht.',
        en: '"What should I paste next?": the sync page shows which of your pages are missing or old (empire, statistics, overview, galaxy, buildings, research, messages, market rate), what they improve and where to find them in the game. The most important ones also show in short on the overview.',
      },
      {
        kind: 'new',
        de: 'AKS-Beuterechner (Tools): Kampfbericht, Nachrichten, Imperium und Marktplatz einfach einfügen – Flug- und Recycler-Deut, Raketen, die Beute jeder Flotte und die Recycler werden ausgefüllt. Mehrere Abrechnungen nebeneinander in Tabs.',
        en: 'ACS loot calculator (tools): just paste the battle report, messages, empire and marketplace – flight and recycler deuterium, missiles, the loot of each fleet and the recyclers are filled in. Several settlements side by side in tabs.',
      },
      {
        kind: 'fix',
        de: 'Admin und Beuteabrechnung zeigen beim schnellen Wechseln oder bei Live-Updates immer den neuesten Stand.',
        en: 'Admin and loot settlement always show the latest data when switching quickly or on live updates.',
      },
      {
        kind: 'fix',
        de: 'Bauplan: Braucht ein Schritt eine Forschung, die ein anderer Planet über mehrere Stufen erforscht, wartet er darauf, statt als nicht möglich zu gelten.',
        en: 'Build order: a step that needs research another planet brings up over several levels waits for it instead of counting as impossible.',
      },
      {
        kind: 'fix',
        de: 'Tastatur: In Dialogen und im Benachrichtigungsfenster bleibt Tab im Fenster, Esc schließt auch die Benachrichtigungen, danach steht der Fokus wieder dort, wo er vorher war.',
        en: 'Keyboard: in dialogs and the notification panel Tab stays inside, Esc also closes the notifications, and the focus returns to where it was.',
      },
      {
        kind: 'fix',
        de: 'Admin: Claim- und Passwort-Links werden nur noch beim Erzeugen angezeigt und sicher gespeichert. Für einen offenen Link steht „offen bis …“, ein neuer Link lässt sich jederzeit erzeugen.',
        en: 'Admin: claim and password links are only shown when created and stored securely. An open link shows "open until …"; a new link can be created at any time.',
      },
      {
        kind: 'fix',
        de: 'Übernimmt ein neuer Spieler den alten Namen eines anderen, landen seine Berichte und Punkte nicht mehr beim früheren Namensträger.',
        en: 'When a new player takes over another player\'s old name, their reports and points no longer end up with the former owner of the name.',
      },
      {
        kind: 'new',
        de: 'Links in den Kampfsimulator, Flug- und IRak-Rechner nehmen die eigenen Schiffe und Verteidigung des Universums mit, auch neue Einheiten wie den Bunker.',
        en: 'Links into the battle simulator, flight and IPM calculator take the universe\'s own ships and defense along, including new units such as the Bunker.',
      },
      {
        kind: 'new',
        de: 'Admin: der Phalanx-Reichweitenfaktor des Universums lässt sich einstellen.',
        en: 'Admin: the phalanx range factor of the universe can be set.',
      },
      {
        kind: 'fix',
        de: 'Eigene Schiffe und Verteidigung eines Universums werden in eingefügten Seiten und Kampfberichten richtig erkannt, auch wenn ein anderes Universum denselben Namen für eine andere Einheit verwendet.',
        en: 'Own ships and defense of a universe are recognised correctly in pasted pages and battle reports, even when another universe uses the same name for a different unit.',
      },
    ],
  },
  {
    date: '2026-11-05',
    items: [
      {
        kind: 'fix',
        de: 'Ein sehr langer Bauplan zeigt bei nicht mehr berechneten Schritten „Plan zu lang“ statt „auf diesem Planeten nicht möglich“.',
        en: 'A very long build order shows "plan too long" for steps it no longer calculates instead of "not possible on this planet".',
      },
      {
        kind: 'fix',
        de: 'Übersicht und Allianz zeigen bei schnell aufeinanderfolgenden Aktualisierungen immer den neuesten Stand.',
        en: 'Overview and alliance always show the latest data when updates come in quickly.',
      },
      {
        kind: 'fix',
        de: 'Flugrechner: ein Link nur mit eigenen Einheiten öffnet keinen neuen Tab mehr.',
        en: 'Flight calculator: a link with own units only no longer opens a new tab.',
      },
      {
        kind: 'fix',
        de: 'Ein Zugang lässt sich nicht mehr zweimal mit demselben Namen in anderer Groß-/Kleinschreibung beantragen.',
        en: 'Access can no longer be requested twice with the same name in different upper/lower case.',
      },
    ],
  },
  {
    date: '2026-11-04',
    items: [
      {
        kind: 'fix',
        de: 'Wenn deine Sitzung abläuft, kommst du zur Anmeldung. Eine Spielernotiz, die nicht gespeichert werden konnte, bleibt als Fehler sichtbar.',
        en: 'When your session expires you are sent to login. A player note that could not be saved stays visible as an error.',
      },
      {
        kind: 'fix',
        de: 'Für ein anderes Mitglied kannst du nur noch Nachrichten und Berichte einfügen, nicht dessen Übersicht, Imperium oder Flottenliste.',
        en: 'For another member you can now only paste messages and reports, not their overview, empire or fleet list.',
      },
      {
        kind: 'fix',
        de: 'Raidpläne ändern sich nicht mehr allein durchs Öffnen der Liste. Neue Flotten, Rückrufe und eine verschobene Ankunft werden übernommen, wenn du eine Übersicht einfügst oder den Raidplaner öffnest.',
        en: 'Raid plans no longer change just by opening the list. New fleets, recalls and a moved arrival are applied when you paste an overview or open the raid planner.',
      },
      {
        kind: 'fix',
        de: 'Die Flottenliste aus dem Seitenquelltext wird auch gespeichert, wenn auf der Übersicht kein Planet ausgewählt ist. Unbekannte Schiffe oder Verteidigung in einem Bericht werden als Warnung angezeigt. Zusammenführen von Spielern behält Raidpläne. Der Optimierte Recycler braucht standardmäßig Werft/Schilde/Impuls 6.',
        en: 'The fleet list from page source is stored even when the overview has no selected planet. Unknown ships or defense in a report show a warning. Merging players keeps raid plans. The Optimized Recycler defaults to shipyard/shields/impulse 6.',
      },
      {
        kind: 'fix',
        de: 'Wenn der Kampfsimulator einmal hängen bleibt, blockiert er die nächsten Simulationen nicht mehr. Sehr viele Syncs hintereinander werden kurz abgewiesen.',
        en: 'If the battle simulator hangs once, it no longer blocks the next simulations. Very many syncs in a short time are refused for a moment.',
      },
      {
        kind: 'fix',
        de: 'Wenn du dein Passwort änderst, gelten deine API-Tokens nicht mehr. Ein Passwort darf höchstens 256 Zeichen haben.',
        en: 'Changing your password now also revokes your API tokens. A password may be at most 256 characters.',
      },
      {
        kind: 'new',
        de: 'Tutorials für Tabs: Wechselst du nach der ersten Tour in einen anderen Tab (Bauen & Forschen, Raidplaner, Expeditionen, Flotten), erklärt eine kurze Tour, was dort neu ist, etwa Abrechnungen und Raid-Statistiken.',
        en: 'Tutorials for tabs: when you switch to another tab after the first tour (build & research, raid planner, expeditions, fleets), a short tour explains what is new there, such as settlements and raid statistics.',
      },
      {
        kind: 'new',
        de: 'Auch das Admin-Panel hat jetzt ein Tutorial: Es erklärt Allianzen, Mitglieder mit Claim- und Passwort-Links, Zugangsanfragen und den Discord-Kanal, für Hub-Admins auch Universen und die Wartung.',
        en: 'The admin panel now has a tutorial too: it explains alliances, members with claim and password links, access requests and the Discord channel, for hub admins also universes and maintenance.',
      },
      {
        kind: 'new',
        de: 'Tutorials gibt es jetzt für alle Menüpunkte: Statistik, Mein Imperium, Marktplatz, Galaxie, Spionageberichte, Fremdspionage, Aktivität, Ingame-Nachrichten, Planeten, Flotten, Forschung, Battle Hall, Expeditionen und Konto. Mit dem „?“ neben dem Titel startest du sie jederzeit wieder.',
        en: 'Tutorials now exist for every menu page: statistics, my empire, market, galaxy, espionage reports, hostile espionage, activity, in-game messages, planets, fleets, research, battle hall, expeditions and account. The "?" next to the title starts them again at any time.',
      },
      {
        kind: 'fix',
        de: 'Beute abrechnen: In der Teilnehmertabelle stehen die Eingabefelder wieder genau unter ihren Spaltennamen.',
        en: 'Settle loot: in the participants table the input fields sit right under their column headers again.',
      },
      {
        kind: 'new',
        de: 'Beute abrechnen hat jetzt ein Tutorial: Beim ersten Besuch erklärt es, dass der Hub alles aus synchronisierten Berichten ausfüllt und du jeden Wert noch von Hand anpassen kannst, und geht alle Bereiche der Seite durch.',
        en: 'Settle loot now has a tutorial: on the first visit it explains that the hub fills in everything from synced reports and that you can still adjust every value by hand, and walks through every part of the page.',
      },
      {
        kind: 'new',
        de: 'Die Tutorials erklären jetzt jeden Tab und die wichtigsten Bedienelemente, im Raidplaner zum Beispiel, wie Abrechnungen aus synchronisierten Kampf-, Flottenrückkehr- und Recyclerberichten von selbst entstehen. Eine Tour, die du durch einen Seitenwechsel abbrichst, kommt beim nächsten Besuch wieder.',
        en: 'The tutorials now explain every tab and the main controls, in the raid planner for example how settlements fill themselves in from synced combat, fleet return and recycler reports. A tour you leave by switching pages comes back on the next visit.',
      },
      {
        kind: 'new',
        de: 'Raid-Statistiken: Alle Tabellen lassen sich nach Spalten sortieren (am Handy per Auswahl) und ein- und ausklappen.',
        en: 'Raid statistics: all tables can be sorted by column (on phones via a selection) and collapsed.',
      },
      {
        kind: 'new',
        de: 'Allianzen können ein Kürzel bekommen (Admin-Bereich, neben dem Allianznamen). Es steht in der Online-Anzeige im Menü, wenn der volle Name dort nicht in die Zeile passt; der volle Name erscheint beim Darüberfahren.',
        en: 'Alliances can have a short tag (admin panel, next to the alliance name). It is shown in the online list in the menu when the full name does not fit on the line; the full name appears on hover.',
      },
      {
        kind: 'new',
        de: 'Tutorials: Beim ersten Öffnen von Übersicht, Seite einfügen, Bauen & Forschen und Raidplaner zeigt der Hub eine kurze Tour mit den wichtigsten Bereichen. Du kannst sie überspringen oder „Nicht mehr anzeigen“ wählen, mit dem „?“ neben der Überschrift neu starten und sie unter Konto ein- oder ausschalten.',
        en: 'Tutorials: the first time you open Overview, Paste a page, Build & research and Raid planner, the hub shows a short tour of the main areas. You can skip it or choose "Don\'t show again", restart it with the "?" next to the title and switch tutorials on or off under Account.',
      },
      {
        kind: 'new',
        de: 'Das Menü oben ist aufgeräumter: Der Universumsname ist jetzt eine Überschrift (der Link ins Spiel zeigt sich beim Darüberfahren), und die Allianz steht bei der Online-Anzeige unten („3 online · Allianzname“).',
        en: 'The menu header is tidier: the universe name is now a heading (the link into the game shows on hover), and the alliance appears in the online list below ("3 online · alliance name").',
      },
      {
        kind: 'new',
        de: 'Der Name des Universums oben im Menü führt jetzt direkt ins Spiel zu diesem Universum.',
        en: 'The universe name at the top of the menu now leads straight to that universe in the game.',
      },
      {
        kind: 'new',
        de: 'Bald inaktiv: Bekommt ein Spieler keine Punkte mehr, zeigt sein Profil, seit welchem Statistik-Update er keine Punkte mehr hatte und ab wann er inaktiv ist. In Übersicht und Statistik steht dann ein „Zz“ neben dem Namen, der Tooltip nennt dasselbe. Die Tage bis inaktiv stellt der Admin im Universum ein (Standard 7).',
        en: 'Inactive soon: when a player stops gaining points, the profile shows since which stat update there were no points and when the player turns inactive. Overview and statistics show a "Zz" next to the name with the same in its tooltip. The admin sets the days until inactive in the universe (default 7).',
      },
      {
        kind: 'new',
        de: 'Expeditionen: Auswertung und Expo-Deck sind jetzt ein Menüpunkt „Expeditionen“ mit zwei Tabs. Alle Tabellen lassen sich per Klick auf die Spalte sortieren (am Handy über eine Auswahl), die Bereiche lassen sich einklappen.',
        en: 'Expeditions: statistics and expedition deck are now one menu entry "Expeditions" with two tabs. All tables sort with a click on a column (on mobile with a selection), the sections can be collapsed.',
      },
    ],
  },
  {
    date: '2026-11-03',
    items: [
      {
        kind: 'new',
        de: 'Raids: Die reservierten Ziele sind kein eigener Menüpunkt mehr, sondern stehen im Tab Planung zwischen den aktuellen und den vergangenen Plänen. „Aktuelle Pläne“ und „Ziele“ lassen sich einklappen.',
        en: 'Raids: the claimed targets are no longer a menu entry of their own but sit in the planning tab between the current and the past plans. "Current plans" and "Targets" can be collapsed.',
      },
      {
        kind: 'new',
        de: 'Raids: wieder mit Fadenkreuz-Symbol; die Knöpfe der Planung stehen wie bei den Abrechnungen über dem Inhalt. In den Raid-Statistiken steht bei jedem Kampfbericht der Spieler des Ziels.',
        en: 'Raids: back to the crosshair icon; the planning buttons sit above the content like in the settlements. The raid statistics show the target player next to each battle report.',
      },
      {
        kind: 'new',
        de: 'Raid-Statistiken: Zu jedem Kampfbericht gibt es Links zum Bericht im Spiel und – wenn er synchronisiert ist – zum lokal gespeicherten Bericht, wie in der Battle Hall.',
        en: 'Raid statistics: every battle report links the report in the game and, once synced, the locally stored report, like the battle hall.',
      },
      {
        kind: 'new',
        de: 'Raids: Raid-Planer und Raid-Statistiken sind jetzt ein Menüpunkt „Raids“ mit den Tabs Planung, Abrechnungen und Statistiken.',
        en: 'Raids: raid planner and raid statistics are now one menu entry "Raids" with the tabs planning, settlements and statistics.',
      },
      {
        kind: 'new',
        de: 'Raid-Statistiken: Raketenangriffe aus den eingefügten „Raketeneinschlag“-Nachrichten – je Mitglied Raketen, abgefangene Raketen, zerstörte Verteidigung und ihr Wert, dazu die Liste der Einschläge.',
        en: 'Raid statistics: missile attacks from the pasted "Missile impact" messages – per member missiles, intercepted missiles, destroyed defense and its value, plus the list of impacts.',
      },
      {
        kind: 'fix',
        de: 'Englische Raketeneinschlag-Nachrichten werden jetzt erkannt (auch für die Beute-Abrechnung).',
        en: 'English missile impact messages are recognized now (also for the loot settlement).',
      },
      {
        kind: 'new',
        de: 'Schiffe & Verteidigung (Admin-Panel und pr0game-Tools): Bunker, Titan Laser und Decoy vom Testserver sind mit Kosten und Voraussetzungen hinterlegt. Wer sie anlegt oder ihre Seite einfügt, bekommt die Werte vorausgefüllt.',
        en: 'Ships & defense (admin panel and pr0game tools): Bunker, Titan Laser and Decoy of the test server are stored with costs and requirements. Adding them or pasting their page fills in the values.',
      },
    ],
  },
  {
    date: '2026-11-02',
    items: [
      {
        kind: 'new',
        de: 'pr0game-Tools: Eigene Werte für Schiffe und Verteidigung in Flugrechner, Kampfsimulator, Beute- und IPM-Rechner, auch neue Einheiten. Die Werte lassen sich aus Quelltexten von Werft, Verteidigung, Technologiebaum und Infoseiten einfügen und bleiben in deinem Browser. Geteilte Links nehmen sie mit. Die bisherigen eigenen Schiffe des Flugrechners werden übernommen.',
        en: 'pr0game tools: own values for ships and defense in the flight calculator, battle simulator, loot and IPM calculator, new units too. The values can be pasted from the page sources of the shipyard, defense, tech tree and info pages and stay in your browser. Shared links carry them. The flight calculator’s custom ships are taken over.',
      },
      {
        kind: 'new',
        de: 'Admin-Panel, Schiffe & Verteidigung: Eingefügte Werft- und Verteidigungsseiten zeigen alle Einheiten des Universums. Fehlende schlägt der Hub zum Ausblenden vor, ausgeblendete, die dort stehen, zum Einblenden.',
        en: 'Admin panel, ships & defense: pasted shipyard and defense pages list every unit of the universe. The hub offers to hide the missing ones and to show hidden ones listed there.',
      },
      {
        kind: 'new',
        de: 'Admin-Panel: Schiffe und Verteidigung pro Universum einstellbar – Kosten, Voraussetzungen, Ladung, Antriebe, Angriff, Schild und Rapidfire, auch neue Einheiten. Die Werte lassen sich aus Quelltexten von Werft, Verteidigung, Technologiebaum und Infoseiten einfügen. Bauen & Forschen, Flugzeiten, Raid-Planer, Kampfsimulator und Beuteabrechnung rechnen dann mit den Werten des Universums.',
        en: 'Admin panel: ships and defense can be set per universe – costs, requirements, cargo, drives, attack, shield and rapidfire, new units too. The values can be pasted from the page sources of the shipyard, defense, tech tree and info pages. Build & research, flight times, raid planner, battle simulator and loot settlement then use the universe’s values.',
      },
      {
        kind: 'new',
        de: 'Admin-Panel: Bestehende Konten lassen sich einer Allianz in einem weiteren Universum zuweisen, statt dort neue Mitglieder anzulegen. Der Ingame-Name wird übernommen und kann geändert werden.',
        en: 'Admin panel: existing accounts can be assigned to an alliance in another universe instead of creating new members there. The in-game name is taken over and can be changed.',
      },
      {
        kind: 'fix',
        de: 'Ein Mitglied ohne Konto, das aus einer Allianz entfernt wird, bleibt in seinen Allianzen anderer Universen erhalten.',
        en: 'A member without an account who is removed from one alliance stays in their alliances of other universes.',
      },
      {
        kind: 'fix',
        de: 'Info-Hinweise werden in Dialogen nicht mehr abgeschnitten. Die Universumseinstellungen erklären jetzt auch Entfernungsfaktoren, runde Galaxien/Systeme und den Noobschutz-Faktor.',
        en: 'Info tooltips are no longer cut off in dialogs. The universe settings now also explain the distance factors, circular galaxies/systems and the noob protection factor.',
      },
      {
        kind: 'fix',
        de: 'Schiffe & Verteidigung: Schwerer Kreuzer, Optimierter Recycler, Behemoth und Void Titan zeigen jetzt ihre Voraussetzungen.',
        en: 'Ships & defense: heavy cruiser, optimized recycler, Behemoth and Void Titan now show their requirements.',
      },
      {
        kind: 'new',
        de: 'Bauliste: Produktionswechsel und Transporte werden nach einem Sync (Imperium als Seitenquelltext, Flottenbewegungen) von selbst abgehakt. Ist ein Speicher zu klein, zeigt der Schritt, wie viel per Transport kommen muss, statt „nicht möglich“. Dazu ein Link zu pr0plan (im Admin-Panel einstellbar).',
        en: 'Build order: production changes and transports are checked off by themselves after a sync (empire page source, fleet movements). If a storage is too small, the step shows how much has to come by transport instead of “not possible”. Plus a link to pr0plan (configurable in the admin panel).',
      },
      {
        kind: 'new',
        de: 'Bauliste unter Bauen & Forschen: Importiere eine Build Order aus pr0plan, ordne ihre Planeten deinen zu und sieh für jeden Schritt, wann er möglich ist – gerechnet ab deinem echten Stand mit Produktion, Speicher und ankommenden Transporten. Schritte lassen sich umsortieren, abhaken und überspringen. Ist der nächste Schritt möglich, kommt eine Benachrichtigung. Weichen die Einstellungen der Datei vom Universum ab, siehst du eine Warnung; gerechnet wird mit den Werten des Hubs.',
        en: 'Build order under build & research: import a build order from pr0plan, map its planets onto yours and see for each step when it is possible – planned from your real state with production, storage and incoming transports. Steps can be reordered, checked off and skipped. You get a notification when the next step is possible. If the file’s settings differ from the universe, you see a warning; the hub’s values are used.',
      },
      {
        kind: 'new',
        de: 'Bauen & Forschen hat einen Tab „Schiffe & Verteidigung“: Anzahl, Kosten und Bauzeit je Einheit, wie viele du dir gerade leisten kannst, wann die nächste bezahlbar ist, und Gesamtkosten und -zeit für eine Menge. Schilde (einmal je Planet), Silo-Platz und eine blockierte Werft sind berücksichtigt.',
        en: 'Build & research has a “Ships & defense” tab: count, cost and build time per unit, how many you can afford right now, when the next one is affordable, and the total cost and time for an amount. Shields (once per planet), silo space and a blocked shipyard are taken into account.',
      },
      {
        kind: 'new',
        de: 'Admin: Die Universum-Einstellungen öffnen sich in einem eigenen Fenster, übersichtlich in aufklappbare Abschnitte gegliedert (auch auf dem Handy). „Universum anlegen“ ist ein Button unter der Liste.',
        en: 'Admin: universe settings open in their own window, organized into collapsible sections (also on phones). “Create universe” is a button below the list.',
      },
    ],
  },
  {
    date: '2026-11-01',
    items: [
      {
        kind: 'new',
        de: 'Universen planen: Admins können für ein Universum einen Starttermin und optional ein Ende festlegen. Bis zum Start zeigt das Universum einen Countdown, danach geht es von selbst los; zum Ende wird es automatisch eingefroren.',
        en: 'Scheduled universes: admins can set a start and optionally an end for a universe. Until the start it shows a countdown, then it opens by itself; at the end it is frozen automatically.',
      },
      {
        kind: 'new',
        de: 'Beendete Universen: Admins können ein Universum beenden, wenn es vorbei ist. Es wird eingefroren: Alle Daten bleiben lesbar, Ressourcen und Countdowns stehen still, synchronisieren und ändern geht nicht mehr, Benachrichtigungen ruhen. Bei Bedarf lässt es sich wieder öffnen.',
        en: 'Ended universes: admins can end a universe once it is over. It is frozen: all data stays readable, resources and countdowns stand still, syncing and changes are no longer possible, notifications rest. It can be reopened if needed.',
      },
      {
        kind: 'new',
        de: 'Battle Hall: Der Hub liest die öffentliche Battle Hall alle paar Stunden selbst ein. Neue Einträge und ihre Kampfberichte kommen so auch dann an, wenn niemand die Battle Hall im Spiel synchronisiert.',
        en: 'Battle hall: the hub reads the public battle hall by itself every few hours. New entries and their battle reports arrive even when nobody syncs the battle hall in the game.',
      },
    ],
  },
  {
    date: '2026-10-31',
    items: [
      {
        kind: 'new',
        de: 'Beute abrechnen und Beuterechner: Statt „gleichmäßig“ lässt sich der Gewinn jetzt nach Prozent aufteilen, mit einem eigenen Anteil pro Teilnehmer. Ohne Angabe bekommen alle gleich viel.',
        en: 'Loot settlement and loot calculator: instead of "equally" the profit can now be split by percent, with a share per participant. Without any, everyone gets the same.',
      },
      {
        kind: 'new',
        de: 'Beute abrechnen: Ein Diagramm zeigt, wie Beute und Trümmerfeld über Kostenausgleich, Gewinn und Helferanteil bei jedem Teilnehmer ankommen, nach Menge oder nach Wert in Deut.',
        en: 'Loot settlement: a diagram shows how loot and debris field go through costs covered, profit and the helpers\' part to each participant, by amount or by value in deuterium.',
      },
      {
        kind: 'new',
        de: 'Battle Hall: Abschiede (Spieler, die aufhören und ihre Flotte absichtlich zerstören lassen) werden erkannt und sind wie im Spiel ausgeblendet. Dafür die Battle Hall im Spiel einmal mit „Abschiede: anzeigen“ einfügen.',
        en: 'Battle hall: farewell battles (players quitting who have their fleet destroyed on purpose) are recognised and hidden like in the game. To get them, paste the battle hall once with "Memorials: only".',
      },
      {
        kind: 'fix',
        de: 'Beute abrechnen: Von Hand eingefügte Berichte zählen nicht mehr doppelt, wenn sie später synchronisiert werden. Ein Transport hakt nur noch eine Lieferung ab, und erst nach dem Festschreiben. Nach erneutem Festschreiben bleiben nur Lieferungen mit unveränderten Beträgen abgehakt.',
        en: 'Loot settlement: reports pasted by hand no longer count twice once they are synced. A transport ticks off only one delivery, and only after finalizing. After finalizing again only deliveries with unchanged amounts stay ticked off.',
      },
      {
        kind: 'new',
        de: 'Beim Synchronisieren siehst du, in welche Beuteabrechnung deine Berichte einfließen. Wird eine Abrechnung festgeschrieben, sagt dir eine Benachrichtigung (Glocke, Push, Discord), was du schickst und bekommst.',
        en: 'When syncing you see which loot settlement your reports count for. When a settlement is finalized, a notification (bell, push, Discord) tells you what you send and get.',
      },
      {
        kind: 'new',
        de: 'Synchronisieren liest jetzt auch Transportberichte, Raketeneinschläge und Recycler-Rückkehr. Beute abrechnen übernimmt daraus die IRaks, schätzt das Recycler-Deut, rechnet das Flug-Deut mit der echten Flugzeit und hakt Lieferungen ab, sobald der Transportbericht synchronisiert ist.',
        en: 'Sync now also reads transport reports, missile impacts and recyclers coming home. The loot settlement takes the missiles from them, estimates the recycler deuterium, computes the flight deuterium with the real flight time and ticks off deliveries once the transport report is synced.',
      },
      {
        kind: 'new',
        de: 'Beute abrechnen: Ein Datenstand zeigt, welche Berichte noch fehlen und wer sie synchronisieren muss. Die Liste der Abrechnungen zeigt den Stand, die verbleibende Zeit zum Verteilen und deine offenen Lieferungen.',
        en: 'Loot settlement: a data status shows which reports are still missing and who has to sync them. The list of settlements shows the stage, the time left to share and your open deliveries.',
      },
      {
        kind: 'new',
        de: 'Beute abrechnen: Die Abrechnung übernimmt später synchronisierte Kampf-, Flottenrückkehr- und Recyclerberichte von selbst, deine Korrekturen bleiben markiert stehen. Mit „Festschreiben“ werden die Zahlen für die Lieferungen eingefroren, „Wieder öffnen“ holt neue Daten.',
        en: 'Loot settlement: reports synced later (battle, fleet return, recycling) flow in by themselves, your corrections stay and are marked. "Finalize" freezes the numbers for the deliveries, "Reopen" takes in new data.',
      },
      {
        kind: 'fix',
        de: 'Koordinatenfelder öffnen auf dem Handy wieder die normale Tastatur, damit man den Doppelpunkt tippen kann.',
        en: 'Coordinate fields open the normal keyboard on phones again, so you can type the colon.',
      },
      {
        kind: 'fix',
        de: 'Angriffe: Entfernt ein Admin eine falsch erkannte Welle, bleibt eine gleiche, ausgeblendete Welle weiter ausgeblendet.',
        en: 'Attacks: when an admin removes a wrongly detected wave, an identical wave that was hidden stays hidden.',
      },
      {
        kind: 'fix',
        de: 'Kampfhalle und Kampfberichte behalten die Namen vom ersten Sync, auch wenn sich ein Spieler umbenennt oder löscht. Die Suche findet Kämpfe mit früheren und aktuellen Namen.',
        en: 'Battle hall and combat reports keep the names of the first sync, even when a player renames or deletes their account. Search finds battles by former and current names.',
      },
      {
        kind: 'fix',
        de: 'Aktivitätsmuster: Galaxie-Sterne nutzen die Serverzeit der kopierten Seite. Spionage oder Kampf kurz vor dem Kopieren erklärt einen Stern damit zuverlässig, auch wenn die Galaxie erst später eingefügt wird.',
        en: 'Activity pattern: galaxy marks use the server time of the copied page. Espionage or a battle shortly before copying now reliably explains a mark, even when the galaxy is pasted later.',
      },
      {
        kind: 'fix',
        de: 'Aktivitätsmuster: Eigene Flotten der Allianz, die kurz vor dem Galaxie-Sync am Planeten ankamen (Spionage, Transport, Angriff …), erklären einen Galaxie-Stern auch ohne gesyncten Bericht.',
        en: 'Activity pattern: own alliance fleets that arrived at the planet shortly before the galaxy sync (espionage, transport, attack …) explain a galaxy mark even without a synced report.',
      },
      {
        kind: 'fix',
        de: 'Aktivitätsmuster: Eine Offline-Meldung streicht nur Galaxie-Sterne im Abstand von 15 Minuten. Nur Galaxie-Sterne heben die Kurve nicht mehr auf volle Höhe, ihre Striche sind blasser.',
        en: 'Activity pattern: an offline report only removes galaxy marks within 15 minutes of it. Galaxy marks alone no longer raise the curve to full height, and their ticks are paler.',
      },
    ],
  },
  {
    date: '2026-10-30',
    items: [
      {
        kind: 'fix',
        de: 'Galaxie: Wird nur ein Teil eines Systems als Text kopiert, gelten die Planeten danach nicht mehr als zerstört.',
        en: 'Galaxy: copying only part of a system as text no longer marks the planets after it as destroyed.',
      },
      {
        kind: 'fix',
        de: 'Spionage-Historie: Beim Weiterscrollen fehlen keine Berichte mehr und es tauchen keine doppelt auf, auch wenn gerade neue Berichte dazukommen.',
        en: 'Spy history: scrolling on no longer skips or repeats reports, even while new reports come in.',
      },
      {
        kind: 'fix',
        de: 'Feindliche Spionage: Der Spieler-Link zeigt nicht mehr auf einen neuen Besitzer des Startplaneten.',
        en: 'Enemy spying: the player link no longer points to a new owner of the start planet.',
      },
      {
        kind: 'fix',
        de: 'Beuteabrechnung: „Aktualisieren“ ohne neue Daten markiert eine gespeicherte Abrechnung nicht mehr als geändert, Transfers lassen sich danach weiter abhaken.',
        en: 'Loot settlement: “Update” without new data no longer marks a saved settlement as changed; transfers can still be ticked afterwards.',
      },
      {
        kind: 'fix',
        de: 'Planet-Aktionen: Art und Dauer eines Claims lassen sich wieder mit den Pfeiltasten wählen, und die Bildschirmtastatur auf Tablets schließt das Menü nicht mehr.',
        en: 'Planet actions: the type and duration of a claim can be picked with the arrow keys again, and the on-screen keyboard on tablets no longer closes the menu.',
      },
      {
        kind: 'fix',
        de: 'Aktionsmenüs auf dem Handy (Planet und Mond, auch im Galaxie-Browser) öffnen sich von unten, damit alle Einträge sichtbar und tippbar bleiben.',
        en: 'Action menus on phones (planet and moon, including the galaxy browser) open from the bottom so every item stays on screen and tappable.',
      },
      {
        kind: 'fix',
        de: 'Aktivitätsmuster: Ein Galaxie-Stern fällt nur weg, wenn Spionage oder ein Kampf an dem Planeten vor dem Galaxie-Sync war; danach bleibt er als uneindeutige Aktivität. Doppelte Sterne aus älteren Syncs werden über die Sync-Zeit gefiltert.',
        en: 'Activity pattern: a galaxy mark is removed only if espionage or a battle at that planet happened before the galaxy was synced; after that it stays as unclear activity. Duplicate marks from older syncs are filtered using sync time.',
      },
      {
        kind: 'new',
        de: 'Aktivitätsmuster: Galaxie-Sterne zählen pro Planet nur einmal pro Stunde – ein Planet wenig, mehrere Planeten in derselben Stunde stärker (bis zum bisherigen Maximum). Eigener Spio oder Kampf auf dem Planeten streicht nur diesen Stern; Offline-Meldungen streichen die Sterne in der Stunde.',
        en: 'Activity pattern: galaxy marks count once per planet per hour – one planet counts little, several planets in the same hour count more (up to the former maximum). Own espionage or a battle on that planet drops only that mark; offline reports drop the marks in that hour.',
      },
      {
        kind: 'new',
        de: 'Aktivitätsmuster: Neben „Onlinezeit melden“ kannst du Offlinezeit melden – der Spieler gilt dann zu dem Zeitpunkt als offline (sichtbar im Muster, ohne die Kurve zu erhöhen).',
        en: 'Activity pattern: besides “Report online time” you can report offline time – the player is then treated as offline at that time (shown in the pattern without raising the curve).',
      },
    ],
  },
  {
    date: '2026-10-29',
    items: [
      {
        kind: 'fix',
        de: 'Spionage-Verlauf: „Neueste Berichte“ lädt beim Scrollen zuverlässig weitere Berichte nach (Fix für abgebrochenes Nachladen).',
        en: 'Spy history: “Latest reports” reliably loads more reports while scrolling (fix for broken pagination).',
      },
      {
        kind: 'new',
        de: 'Spionage-Verlauf: „Neueste Berichte“ zeigt beim Scrollen mehr Einträge (wie in der Übersicht), nicht nur die ersten 50.',
        en: 'Spy history: “Latest reports” loads more entries as you scroll (like the overview), not just the first 50.',
      },
      {
        kind: 'fix',
        de: 'Fremdspionage: Spionennamen sind klickbar und öffnen das Spielerprofil, wenn der Spieler im Hub bekannt ist – wie bei Spionageberichten.',
        en: 'Hostile espionage: spy names are clickable and open the player profile when that player is known in the hub, like on spy reports.',
      },
      {
        kind: 'new',
        de: 'Aktivität: Verschwindet ein bekannter Planet oder Mond in der Galaxie, erscheinen „Planet zerstört“ bzw. „Mond zerstört“ (neben „Neuer Planet“ / „Neuer Mond“).',
        en: 'Activity: when a known planet or moon disappears from the galaxy view, “Planet destroyed” or “Moon destroyed” entries appear (alongside new planet/moon).',
      },
      {
        kind: 'fix',
        de: 'Admin-Panel: Den Abschnitt „Flottenbewegungen“ (falsch gespeicherte Angriffe entfernen) sehen und nutzen nur noch Hub-Administratoren, nicht Allianz-Admins.',
        en: 'Admin panel: only hub administrators can see and use the “Fleet movements” section to remove wrongly stored attacks; alliance admins cannot.',
      },
    ],
  },
  {
    date: '2026-10-28',
    items: [
      {
        kind: 'fix',
        de: 'Admin-Panel: Im Abschnitt „Flottenbewegungen“ heißt der Entfernen-Button wieder „Entfernen“ (statt Platzhaltertext).',
        en: 'Admin panel: the “Fleet movements” section shows “Remove” on its button again instead of a missing translation placeholder.',
      },
      {
        kind: 'fix',
        de: 'Admin-Panel: Hub-Administratoren können falsch gespeicherte Angriffe aus den Flottenlisten eines Mitglieds entfernen (Abschnitt „Flottenbewegungen“).',
        en: 'Admin panel: hub administrators can remove wrongly stored attacks from a member’s saved fleet lists (“Fleet movements” section).',
      },
      {
        kind: 'fix',
        de: 'Sync: Eingehende Angriffe ohne Schiffsliste in der Zeile („Eine Flotten vom …“) gelten wieder als feindlich, nicht als fremde Flotte.',
        en: 'Sync: incoming attacks without a ship list in the line (“A fleet from …”) are marked hostile again on the attacked member’s overview, not foreign.',
      },
      {
        kind: 'fix',
        de: 'Sync: Flotten aus kopierter Übersicht oder Phalanx mit Ankunftsuhr über einem Tag (z. B. „3T 17:13:37“) werden wieder erkannt – für alle Missionen.',
        en: 'Sync: fleet events from a copied overview or phalanx whose arrival clock is more than a day away (e.g. “3T 17:13:37”) are recognised again for every mission.',
      },
      {
        kind: 'fix',
        de: 'Battle Hall: Das Todesstern-Symbol bei Mondzerstörungen ist neutral grau hinterlegt statt in der Gewinner-/Verlierer-Farbe des Namens.',
        en: 'Battle Hall: the death star icon for moon destruction uses a neutral grey badge instead of the attacker name’s win/loss colour.',
      },
      {
        kind: 'fix',
        de: 'Battle Hall und lokal archivierte Kampfberichte: Ein erneuter Sync, nachdem Spieler im Spiel gelöscht wurden, überschreibt gespeicherte Namen nicht mehr durch „–“ oder leere Einträge.',
        en: 'Battle Hall and locally archived battle reports: syncing again after players were deleted in the game no longer overwrites stored names with “–” or blanks.',
      },
      {
        kind: 'fix',
        de: 'Battle Hall: Die Spielersuche findet Kämpfe auch über frühere Namen (wie in der Übersicht).',
        en: 'Battle Hall: player search finds battles by former names too (like on the overview).',
      },
      {
        kind: 'new',
        de: 'Battle Hall: Lokal archivierte Mondzerstörungen sind am Todesstern-Symbol hinter den Angreifer-Namen erkennbar.',
        en: 'Battle Hall: locally archived moon-destruction battles show a death star icon after the attackers’ names.',
      },
      {
        kind: 'fix',
        de: 'Kampfberichte zur Mondzerstörung werden wieder erkannt – beim Archiv aus der Battle Hall und beim Einfügen als Text.',
        en: 'Moon-destruction battle reports are recognised again when archived from the battle hall and when pasted as text.',
      },
    ],
  },
  {
    date: '2026-10-27',
    items: [
      {
        kind: 'fix',
        de: 'Marktplatz: Die Kursquelle heißt jetzt „genau“, „geschätzt“ oder „von Hand“ – auch die normal kopierte Seite liefert den genauen Kurs. Ein unveränderter Kurs erzeugt keine doppelten Einträge im Verlauf mehr.',
        en: 'Marketplace: the rate source now reads "exact", "estimated" or "by hand" – a normally copied page gives the exact rate too. An unchanged rate no longer adds duplicate rows to the history.',
      },
      {
        kind: 'fix',
        de: 'Beute abrechnen: Der Marktkurs aus dem Marktplatz wird jetzt beim Erstellen aus Hub-Daten als Kurs übernommen, und „Aktualisieren aus Hub-Daten“ übernimmt einen neuen Marktkurs, solange du die Kurse nicht von Hand geändert hast.',
        en: 'Loot settlement: the market rate from the marketplace is now used as the rates when creating from hub data, and "Update from hub data" takes over a new market rate as long as you have not changed the rates by hand.',
      },
      {
        kind: 'new',
        de: 'Marktplatz: Der Handelsverlauf der Marktplatz-Seite wird bei jedem Sync mitgesammelt und auf der Seite „Marktplatz“ einklappbar angezeigt. „Allianz“ bei einem Angebot heißt: eigene Allianz oder eine Allianz mit Vertrag (im Spiel grün markiert).',
        en: 'Marketplace: the trade history of the marketplace page is collected with every sync and shown, collapsible, on the "Marketplace" page. "Alliance" on an offer means the own alliance or an alliance with a pact (marked green in the game).',
      },
      {
        kind: 'new',
        de: 'Marktplatz: Kopiere die Marktplatz-Seite aus dem Spiel und füge sie unter Synchronisieren ein. Der Hub merkt sich den Marktkurs (genau aus dem Seitenquelltext, sonst geschätzt) und zeigt ihn mit den offenen Angeboten auf der neuen Seite „Marktplatz“, wo du ihn auch von Hand setzen kannst. Neue Angebote erscheinen im Aktivitätslog, und in der Beute-Abrechnung übernimmst du den Marktkurs mit einem Klick auf „Marktkurs“.',
        en: 'Marketplace: copy the marketplace page in the game and paste it under Sync. The hub keeps the market rate (exact from the page source, otherwise estimated) and shows it with the open offers on the new "Marketplace" page, where you can also set it by hand. New offers show up in the activity log, and in the loot settlement the “Market rate” button takes it over with one click.',
      },
      {
        kind: 'new',
        de: 'Standard-Universum: Admins können ein Universum festlegen, in dem man direkt landet, wenn man den Hub öffnet. Die Universenliste erreichst du weiterhin über das Menü „Universen“.',
        en: 'Default universe: admins can pick a universe you land in directly when opening the hub. The universe list is still available from the “Universes” menu.',
      },
      {
        kind: 'new',
        de: 'Schnellzugriff auf die Tools: Ein Klick auf „pr0game Hub“ im Menü (am Handy oben in der Leiste) führt zu den Tools.',
        en: 'Quick access to the tools: clicking “pr0game Hub” in the menu (in the top bar on mobile) takes you to the tools.',
      },
      {
        kind: 'new',
        de: 'Mondzerstörungsrechner bei den Tools: Chance, einen Mond mit Todessternen zu zerstören und dabei die Flotte zu verlieren, auch über mehrere Wellen, und eine Empfehlung, wie viele Todessterne und Wellen ein Mond für die gewünschte Chance braucht. Im Hub öffnet das Aktionsmenü eines Mondes den Rechner mit dem Durchmesser aus der Galaxie (dafür die Galaxie als Seitenquelltext einfügen).',
        en: 'Moon destruction calculator in the tools: the chance to destroy a moon with Death Stars and to lose the fleet doing so, also over several waves, and a recommendation of how many Death Stars and waves a moon needs for the wanted chance. In the hub, the action menu of a moon opens the calculator with the diameter from the galaxy (paste the galaxy as page source for that).',
      },
      {
        kind: 'new',
        de: 'Zugang anfragen: Auf der Anmeldeseite können Leute ohne Account Nutzername, Passwort und eine Nachricht (Pflicht) hinterlegen. Ein Admin weist die Anfrage einem Spieler ohne Account zu, danach kann sich der Spieler mit diesen Daten anmelden. Admins werden über neue Anfragen benachrichtigt (Glocke, Push und Discord, wenn eingerichtet). Allianz-Admins sehen die Anfragen auf der Glocke und können sie Spielern ihrer eigenen Allianz zuweisen.',
        en: 'Request access: on the login page, people without an account can leave a username, password and a message (required). An admin assigns the request to a player without an account, after which that player can log in with these details. Admins are notified of new requests (bell, push and Discord if set up). Alliance admins see requests on the bell and can assign them to players of their own alliance.',
      },
      {
        kind: 'new',
        de: 'Aktivitätsmuster: Bei Spielern der eigenen Allianz zählen jetzt auch ihre Synchronisierungen und die Zeiten, in denen sie den Hub offen hatten (nur wenn sie Online-Status bzw. Synchronisierungen teilen). Der Punktezuwachs erscheint als graue Stufenfläche je Statistik-Zeitraum (6 h) im Vergleich zu den anderen Zeiträumen des Spielers: keine Punkte heißt keine Aktivität, viele Punkte viel Aktivität.',
        en: 'Activity pattern: for players of your own alliance, their syncs and the times they had the hub open now count too (only if they share their online status or syncs). Point gains now show as a grey stepped area per statistics window (6 h) compared with the player’s other windows: no points means no activity, many points much activity.',
      },
      {
        kind: 'new',
        de: 'Aktivitätsmuster auf der Spielerseite: zeigt, wann ein Spieler über den Tag meist online ist – aus Spionagen, Kämpfen, Nachrichten, Flottenbewegungen, Punktezuwachs und Galaxie-Aktivität, wahlweise für die letzten 24 Stunden oder 7 Tage. Mit „Onlinezeit melden“ trägst du selbst ein, dass ein Spieler gerade (oder zu einer bestimmten Zeit) online war.',
        en: 'Activity pattern on the player page: shows when a player is usually online over the day – from espionage, battles, messages, fleet movements, point gains and galaxy activity, for the last 24 hours or 7 days. With “Report online time” you note yourself that a player is (or was at a certain time) online.',
      },
      {
        kind: 'fix',
        de: 'Flottenbewegungen teilen: Marktplatz- und Transferflüge lassen sich jetzt in den Kontoeinstellungen ausblenden.',
        en: 'Sharing fleet movements: marketplace and transfer flights can now be hidden in the account settings.',
      },
    ],
  },
  {
    date: '2026-10-26',
    items: [
      {
        kind: 'fix',
        de: 'Kampfsimulator aus dem Spionageverlauf: Deine Forschungen und dein nächster Planet als Start werden jetzt für den Angreifer übernommen.',
        en: 'Battle simulator from the spy history: your research and your nearest planet as start are now filled in for the attacker.',
      },
      {
        kind: 'new',
        de: '„n“ und „s“ werden jetzt auch in Galaxie, Statistik, Spielerinfo und Aktivität aus deinen Punkten berechnet, wenn der Noobschutz des Universums eingetragen ist.',
        en: '"N" and "S" are now also calculated from your points in the galaxy, statistics, player info and activity once the universe’s noob protection is entered.',
      },
      {
        kind: 'new',
        de: 'Übersicht: „n“ und „s“ werden aus deinen Punkten berechnet, sobald der Admin den Noobschutz des Universums (Limit, Faktor) eingetragen hat. Vorher galt die Sicht dessen, der zuletzt synchronisiert hat.',
        en: 'Overview: "N" and "S" are calculated from your points once the admin has entered the universe’s noob protection (limit, factor). Before, they showed the view of whoever synced last.',
      },
      {
        kind: 'new',
        de: 'Übersicht: Neue Filter „Schwache (n) aus“ und „Starke (s) aus“ blenden Spieler mit diesem Status aus, „Planeten aus“ zeigt nur noch Monde.',
        en: 'Overview: new filters "hide weak (N)" and "hide strong (S)" hide players with that status, "hide planets" shows only moons.',
      },
      {
        kind: 'new',
        de: 'Imperium: Mit dem Auge an einer eigenen Flotte teilst du sie mit der Allianz oder nicht, wie bei Ingame-Nachrichten, auch wenn du Flottenbewegungen im Konto sonst nicht teilst. Der Rückflug derselben Flotte folgt automatisch.',
        en: 'Empire: the eye on one of your fleets shares it with the alliance or not, like in-game messages, even if you otherwise do not share fleet movements under Account. The return of the same fleet follows automatically.',
      },
      {
        kind: 'new',
        de: 'Konto: Neue Option „Anderen zeigen, wenn ich etwas synchronisiere“. Ausgeschaltet bekommen andere Mitglieder keinen Hinweis mehr mit deinem Namen, wenn du etwas einfügst; die Daten sehen sie weiterhin.',
        en: 'Account: new option "Show others when I sync something". When it is off, other members no longer get a hint with your name when you paste something; they still see the data.',
      },
      {
        kind: 'new',
        de: 'Monde sind in Tabellen jetzt nur noch mit dem Mond-Symbol markiert statt mit Symbol und Wort, die Spalten werden dadurch schmaler.',
        en: 'Moons in tables are now marked with just the moon symbol instead of symbol and word, so the columns get narrower.',
      },
      {
        kind: 'new',
        de: 'Übersicht: In den Spalten Angriff und Spio läuft ein Countdown, solange ein Angriff oder eine Spionage eines Mitglieds auf den Planeten unterwegs ist (wie im FF-Hub). Der Tooltip zeigt, wer fliegt und wann die Flotte ankommt.',
        en: 'Overview: the Attack and Spy columns show a countdown while an attack or spying of a member is on its way to the planet (like FF-Hub). The tooltip shows who is flying and when the fleet arrives.',
      },
      {
        kind: 'new',
        de: 'Kampfsimulator: Nach einer Simulation öffnet „Nächste Welle“ einen neuen Tab mit den übrigen Schiffen und der Verteidigung beider Seiten und den Ressourcen nach der Beute, so lassen sich mehrere Wellen nacheinander simulieren.',
        en: 'Battle simulator: after a simulation, "Next wave" opens a new tab with the ships and defense left on both sides and the resources after the loot, so several waves can be simulated one after another.',
      },
      {
        kind: 'fix',
        de: 'Kampfsimulator: Flotten lassen sich per Doppelklick auf ihren Tab wieder umbenennen, und ein einzelner Tab hat rechts wieder Abstand.',
        en: 'Battle simulator: fleets can be renamed by double-clicking their tab again, and a single tab has its right padding back.',
      },
      {
        kind: 'fix',
        de: 'Kampfsimulator und AKS-Beuterechner nutzen auf breiten Bildschirmen mehr Breite, die Tabellen müssen weniger scrollen.',
        en: 'Battle simulator and ACS loot calculator use more width on wide screens, so the tables need less scrolling.',
      },
      {
        kind: 'fix',
        de: 'Kampfsimulator: Auch der Planet zeigt die Antriebsforschung, die Spalte Wiederaufgebaut steht ganz hinten, und die Verlusttabellen passen in ihre halbe Breite. Mehr Abstand im Ergebnis.',
        en: 'Battle simulator: the planet shows its drive research too, the rebuilt column is last, and the loss tables fit their half width. More space in the result.',
      },
      {
        kind: 'new',
        de: 'Kampfsimulator: Haltende Flotten beim Verteidiger haben jetzt Start, Geschwindigkeit und Antriebsforschung. Ihre Flugzeit wird angezeigt und ihr Deuterium geht in die Bilanz des Verteidigers ein. Forschung und Schiffe stehen auf beiden Seiten auf gleicher Höhe.',
        en: 'Battle simulator: fleets holding at the defender now have a start, speed and drive research. Their flight time is shown and their deuterium goes into the defender balance. Research and ships of both sides are at the same height.',
      },
      {
        kind: 'fix',
        de: 'Kampfsimulator: Das Ergebnis flackert beim Simulieren nicht mehr, beim Angreifer fehlt die unnötige Spalte Wiederaufgebaut, und die Verteidigung des Planeten hat einen Link zum IRak-Rechner.',
        en: 'Battle simulator: the result no longer flickers when simulating, the attacker no longer has the needless rebuilt column, and the planet defense links to the IPM calculator.',
      },
      {
        kind: 'new',
        de: 'Kampfsimulator: Beide Seiten können Recycler zum Trümmerfeld schicken. Der Dialog zeigt Flugzeit, Deuterium und Ladekapazität, das Deuterium geht in die Bilanz ein. Außerdem stehen die wahrscheinliche Rundenzahl im Ergebnis und die Forschung beider Seiten auf einer Linie.',
        en: 'Battle simulator: both sides can send recyclers to the debris field. The dialog shows flight time, deuterium and cargo space, the deuterium goes into the balance. The result also shows the likely number of rounds, and the research of both sides is on one line.',
      },
      {
        kind: 'new',
        de: 'Kampfsimulator: Die Flotten tragen Namen. Aus dem Raid-Planer kommen die Mitglieder und Gastspieler mit, aus Plan und Spionagebericht der Zielspieler. Per Doppelklick auf eine Flotte lässt sie sich umbenennen.',
        en: 'Battle simulator: fleets carry names. From the raid planner come the members and guest players, from the plan and spy report the target player. Double-click a fleet to rename it.',
      },
      {
        kind: 'new',
        de: 'Kampfsimulator: Für jede Einheit steht jetzt das Verlustrisiko da, und die Durchschnitte haben Nachkommastellen (z. B. 1,8 von 2 Kleinen Transportern übrig). So sieht man auch bei kleinen Kämpfen, wie wahrscheinlich ein Verlust ist.',
        en: 'Battle simulator: each unit now shows its loss risk, and the averages have decimals (e.g. 1.8 of 2 small cargos left). Even small battles show how likely a loss is.',
      },
      {
        kind: 'new',
        de: 'Kampfsimulator: Enter startet die Simulation, die Gewinnchancen stehen neben dem Knopf. Die Menüs der Seiten können alle Flotten entfernen oder nur die Schiffe zurücksetzen. Standard für die Flotte im Trümmerfeld ist jetzt 40 %.',
        en: 'Battle simulator: Enter starts the simulation, the win chances stand next to the button. The menus of both sides can remove all fleets or only reset the ships. The default share of the fleet in the debris field is now 40 %.',
      },
      {
        kind: 'new',
        de: 'Kampfsimulator: Angreifer und Verteidiger stehen sich auf gleicher Höhe gegenüber. Der Spionagebericht wird über das „⋯“-Menü der Verteidiger eingefügt, beide Menüs können alle Flotten entfernen. Jede Flotte lässt sich über ein × in ihrem Tab entfernen. Solarsatelliten stehen beim Verteidiger nach den Schiffen.',
        en: 'Battle simulator: attackers and defenders face each other at the same height. The spy report is pasted from the "⋯" menu of the defenders, both menus can remove all fleets. Each fleet can be removed with an × in its tab. Solar satellites are listed after the ships on the defender side.',
      },
      {
        kind: 'new',
        de: 'Kampfsimulator: Für Angreifer und Verteidiger steht jetzt die Bilanz in Metall, Kristall, Deuterium und DSE da, mit Verlusten, Beute, Treibstoff und Trümmerfeld. Ein Schalter legt fest, wer das Trümmerfeld bekommt, vorbelegt mit dem Gewinner.',
        en: 'Battle simulator: attacker and defender now show their balance in metal, crystal, deuterium and DSU, with losses, loot, fuel and debris. A switch sets who gets the debris field, the winner by default.',
      },
      {
        kind: 'new',
        de: 'Kampfsimulator: Angreifer und Verteidiger stehen nebeneinander, das Ergebnis darunter. Mehrere Simulationen lassen sich in Tabs offen halten wie im Flugzeitrechner, und die Anzahl der Kämpfe ist frei einstellbar.',
        en: 'Battle simulator: attackers and defenders side by side, the result below. Several simulations can stay open in tabs like in the flight calculator, and the number of battles can be set freely.',
      },
      {
        kind: 'new',
        de: 'API: Der Kampfsimulator lässt sich mit einem API-Token (Account → API-Tokens) auch aus Skripten und von KI-Agenten nutzen, auf Wunsch mit dem neuesten Spionagebericht eures Ziels.',
        en: 'API: the battle simulator can be used with an API token (Account → API tokens) from scripts and AI agents too, optionally with your newest spy report of the target.',
      },
      {
        kind: 'new',
        de: 'Kampfsimulator: „Schildkuppeln zuerst“ ist eine Einstellung pro Universum (standardmäßig aus), weil nicht jedes Universum diese Regel hat.',
        en: 'Battle simulator: "Shield domes first" is a setting per universe (off by default), as not every universe has this rule.',
      },
      {
        kind: 'new',
        de: 'Raid-Planer und Spionage-Verlauf öffnen den neuen Kampfsimulator mit allen Flotten, Forschungen und dem Spionagebericht. Im Spionage-Verlauf stehen die drei Simulatoren jetzt in einem Menü „Simulieren“. Admins stellen pro Universum ein, wie viel Flotte und Verteidigung ins Trümmerfeld geht.',
        en: 'The raid planner and the spy history open the new battle simulator with all fleets, research and the spy report. In the spy history the three simulators are now in one "Simulate" menu. Admins set per universe how much fleet and defense goes into the debris field.',
      },
      {
        kind: 'new',
        de: 'Neues Tool: Kampfsimulator. Er rechnet jeden Kampf viele Male mit der Kampf-Engine des Spiels, auch mit dem Stun der Ionengeschütze. Er zeigt Gewinnchance, Verluste, Trümmerfeld, Beute, Mondchance und Flugzeiten, mit AKS und eingefügtem Spionagebericht. Die Anteile von Flotte und Verteidigung im Trümmerfeld sind einstellbar.',
        en: "New tool: battle simulator. It runs each battle many times on the game's battle engine, including the stun of ion cannons. It shows win chance, losses, debris, loot, moon chance and flight times, with ACS and a pasted spy report. The fleet and defense shares of the debris field can be set.",
      },
      {
        kind: 'fix',
        de: 'Tools: Auf dem Handy überlappen sich lange Feldnamen mit Info-Knopf nicht mehr. Die Köpfe der Tools zeigen nur noch den Titel.',
        en: 'Tools: on phones long field names with an info button no longer overlap. The tool headers show the title only.',
      },
    ],
  },
  {
    date: '2026-10-25',
    items: [
      {
        kind: 'new',
        de: 'Der Link zum IRak-Rechner startet vom nächsten eigenen Planeten mit Raketensilo und trägt dessen Silo-Stufe und Interplanetarraketen aus dem Imperium ein.',
        en: 'The link to the IPM calculator starts from the nearest own planet with a missile silo and fills in its silo level and interplanetary missiles from the empire page.',
      },
      {
        kind: 'new',
        de: 'Im Spionage-Verlauf, im Aktionsmenü eines Planeten und im Angriffsplaner gibt es einen Link zum IRak-Rechner. Aus dem Spionage-Verlauf sind Verteidigung, Abfangraketen und Panzerung schon eingetragen, bei einem Mond die Abfangraketen des Planeten.',
        en: 'The spy history, the action menu of a planet and the raid planner link to the IPM calculator. From the spy history, defense, interceptors and armour are already filled in, for a moon the interceptors of its planet.',
      },
      {
        kind: 'new',
        de: 'Neues Tool: der IRak-Rechner. Er zeigt, was Interplanetarraketen zerstören (mit Abfangraketen, Primärziel, Waffen und Panzerung wie im Spiel), wie viele Raketen für alles oder das Primärziel nötig sind, Reichweite und Flugzeit. Einen Spionagebericht kannst du direkt einfügen.',
        en: 'New tool: the IPM calculator. It shows what interplanetary missiles destroy (with interceptors, primary target, weapons and armour as in the game), how many missiles clear everything or the primary target, range and flight time. You can paste a spy report straight in.',
      },
      {
        kind: 'new',
        de: 'Flugrechner gibt es jetzt auch auf Deutsch. Flugrechner, Beuterechner und die Tool-Übersicht haben denselben Kopf mit EN/DE-Umschalter und „Link teilen“; die gewählte Sprache gilt für alle Tools, bis zur ersten Wahl ist es Englisch.',
        en: 'The flight calculator is now available in German. Flight calculator, loot calculator and the tools overview share the same header with an EN/DE switch and "Share link"; the chosen language applies to all tools, English until you pick one.',
      },
      {
        kind: 'new',
        de: 'Die Tools-Startseite und die einzelnen Tools (Flugrechner, Beuterechner, IRak-Rechner) verlinken im Footer den Quellcode.',
        en: 'The tools index and the single tools (flight calculator, loot calculator, IPM calculator) link to the source code in the footer.',
      },
      {
        kind: 'new',
        de: 'Unter Neuigkeiten gibt es jetzt einen Link zum Quellcode des Hubs.',
        en: "What's new now has a link to the hub's source code.",
      },
      {
        kind: 'fix',
        de: 'Sicherheit: Passwort-Links für Mitglieder mit Konto erstellen nur noch globale Admins. Wer so ein Link nutzt, wird überall sonst abgemeldet, API-Tokens werden gelöscht.',
        en: 'Security: only global admins can create password links for members with an account. Using such a link logs the account out everywhere else and deletes its API tokens.',
      },
      {
        kind: 'fix',
        de: 'Große eingefügte Seiten werden schneller verarbeitet und brauchen weniger Speicher auf dem Server.',
        en: 'Big pasted pages are processed faster and need less memory on the server.',
      },
      {
        kind: 'fix',
        de: 'Übersicht und Statistik laden deutlich schneller, vor allem in Universen mit langer Statistik-Historie.',
        en: 'Overview and statistics load much faster, above all in universes with a long statistics history.',
      },
      {
        kind: 'new',
        de: 'Admin: Neuer Bereich „System“ mit Datenbankgröße und Wachstum, Speicher, Antwortzeiten und Nutzung des Hubs.',
        en: 'Admin: new "System" section with the hub\'s database size and growth, memory, response times and usage.',
      },
      {
        kind: 'fix',
        de: 'Flugrechner: Auf dem Handy lässt sich die Seite nicht mehr seitlich verschieben.',
        en: 'Flight calculator: the page no longer scrolls sideways on mobile.',
      },
      {
        kind: 'new',
        de: 'Galaxie: Die universe.json lässt sich jetzt auch direkt im Menü neben dem Titel herunterladen.',
        en: 'Galaxy: the universe.json can now also be downloaded right from the menu next to the title.',
      },
      {
        kind: 'fix',
        de: 'Expeditionen: Die Spielerauswahl steht jetzt bei der Verteilung, auf die sie wirkt, und zeigt zuerst deine eigenen Expeditionen. Die Erträge der Allianz zeigen weiterhin alle.',
        en: 'Expeditions: the player choice now sits at the distribution it applies to and starts with your own expeditions. The alliance yields still show everyone.',
      },
      {
        kind: 'new',
        de: 'Nachrichten mit aufgeräumten Filtern, Allianz-Seiten mit einklappbarem Stand je Mitglied, Mitglieder-Auswahl im Imperium und im Deck oben neben dem Titel. „Abrechnung aus Bericht“ öffnet sich als Fenster.',
        en: 'Messages with tidier filters, alliance pages with a collapsible sync state per member, the member select in the empire and the deck next to the title. "Settlement from report" opens as a dialog.',
      },
      {
        kind: 'fix',
        de: 'Statistik: Die grünen/roten Kästchen zeigen jetzt auch bei älteren Kategorien und Seiten rot an, sobald ein neuerer Stand eingefügt wurde.',
        en: 'Statistics: the green/red boxes now also turn red for older categories and pages as soon as a newer update has been pasted.',
      },
      {
        kind: 'new',
        de: 'Kürzere Seiten: Abrechnung mit einklappbaren Bereichen, lange Listen (Raids, Recycling, Expeditionen, Feindspionage) zeigen zuerst die neuesten 20 mit „Alle anzeigen“. Die Aktualitätskarte der Galaxie ist einklappbar und passt aufs Handy.',
        en: 'Shorter pages: settlements with collapsible sections, long lists (raids, recycling, expeditions, hostile spying) show the newest 20 first with "Show all". The galaxy freshness map is collapsible and fits phones.',
      },
      {
        kind: 'new',
        de: 'Kurze Bestätigungen im Raid-Planer (z. B. „Plan angelegt“, „Gespeichert“) und Platzhalter beim Laden statt leerer Seiten.',
        en: 'Short confirmations in the raid planner (e.g. "Plan created", "Saved") and placeholders while loading instead of empty pages.',
      },
      {
        kind: 'new',
        de: 'Admin-Bereich mit einklappbaren Abschnitten. Statistik: Kategorie auf dem Handy als Auswahl. Bauen & Forschen: aufgeräumte Umschalter, Filter auf dem Handy als Auswahl. Spionage-Verlauf mit beschrifteten Feldern.',
        en: 'Admin area with collapsible sections. Statistics: category as a select on phones. Build & research: tidier switches, filters as a select on phones. Spy history with labelled fields.',
      },
      {
        kind: 'new',
        de: 'Neue Einstellung „Aktivität“ im Konto: Du kannst ausblenden, auf welcher Seite du gerade bist. Andere sehen dich dann weiter als online, aber ohne Seite.',
        en: 'New "Activity" setting in your account: you can hide which page you are currently on. Others still see you as online, but without the page.',
      },
      {
        kind: 'fix',
        de: 'Wer aus der letzten Allianz entfernt wird, wird abgemeldet und seine API-Tokens werden gelöscht.',
        en: 'Anyone removed from their last alliance is logged out and their API tokens are deleted.',
      },
      {
        kind: 'new',
        de: 'Handy: Abrechnung, Kampfberichte, Retime-Tabelle und weitere Listen passen jetzt ohne seitliches Scrollen auf den Bildschirm. Lange Bereiche (Forschung und Statusverlauf beim Spieler, Flotten im Imperium, Aktivitäts-Tage) lassen sich einklappen. „Mehr“ in der Leiste unten zeigt, wenn Angriffe oder Raid-Pläne warten.',
        en: 'Phones: settlements, battle reports, the retime table and other lists now fit the screen without scrolling sideways. Long sections (research and status history of a player, fleets in the empire, activity days) can be collapsed. "More" in the bottom bar shows when attacks or raid plans are waiting.',
      },
      {
        kind: 'new',
        de: 'Übersicht: Filter aufgeräumt. Suche und Umschalter Planeten/Spieler bleiben sichtbar, die übrigen Filter sind gruppiert hinter „Filter“ (auf dem Handy als Fenster von unten). Aktive Filter erscheinen als Chips und lassen sich einzeln entfernen oder alle zurücksetzen. Inaktive: alle, ausblenden oder nur Inaktive.',
        en: 'Overview: filters tidied up. Search and the planets/players switch stay visible, the other filters are grouped behind "Filters" (a sheet from the bottom on phones). Active filters show as chips that can be removed one by one or reset. Inactive: all, hide or only inactive.',
      },
      {
        kind: 'new',
        de: 'Raid-Planer neu aufgebaut: Die Übersicht zeigt zuerst deine nächsten Starts, feindliche Angriffe und die aktuellen Pläne als kompakte Liste. Jeder Plan hat eine eigene Seite mit dem nächsten Schritt für dich (z. B. Flotte hinzufügen oder Startzeit mit Countdown), den Flotten aller Mitglieder und einem Menü für alles Weitere. Formulare öffnen sich als Dialog, auf dem Handy von unten.',
        en: 'Raid planner rebuilt: the overview shows your next launches, hostile attacks and the current plans as a compact list first. Every plan has its own page with your next step (e.g. add your fleet, or the launch time with a countdown), the fleets of all members and a menu for everything else. Forms open as dialogs, on phones from the bottom.',
      },
      {
        kind: 'new',
        de: 'Neue, einheitliche Symbole statt Emojis überall im Hub (Glocken, Monde, Pfeile, Warnungen, Schließen-Knöpfe), mit besserer Lesbarkeit für Screenreader. Auf dem Handy ist alles etwas kompakter, Bereiche wie die Phalanx-Liste in der Galaxie lassen sich einklappen und merken sich das.',
        en: 'New, consistent icons instead of emoji throughout the hub (bells, moons, arrows, warnings, close buttons), also readable for screen readers. On phones everything is a bit more compact; sections like the phalanx list in the galaxy view can be collapsed and remember it.',
      },
      {
        kind: 'fix',
        de: 'Kampfsimulationen: Mitglieder ohne bekannte Forschung bekommen Waffen, Schild und Panzerung aus der Simulation, statt mit 0 in den Simulator zu gehen.',
        en: 'Battle simulations: members without known research get weapons, shields and armour from the simulation instead of going into the simulator with 0.',
      },
      {
        kind: 'fix',
        de: 'Kampfsimulationen: Forschungen werden richtig übernommen (250 % sind Stufe 15, nicht 25). Bereits übernommene Simulationen bitte neu einfügen. Eine Simulation wird beim Sync und bei Abrechnungen nicht mehr als echter Kampf mit ihrer Zeit gespeichert.',
        en: 'Battle simulations: research is taken over correctly (250 % is level 15, not 25). Please paste simulations taken over before again. A simulation is no longer stored as a real battle with its time when syncing or settling.',
      },
      {
        kind: 'new',
        de: 'Abgebrochene Angriffe kommen aus dem Übersichts-Sync in den Raid-Planer: Fliegt eine Flotte laut Übersicht vor der Ankunft zurück, gilt sie als zurückgerufen. Sind alle Flotten zurückgerufen, wird der Plan abgebrochen und die Reservierung freigegeben.',
        en: 'Recalled attacks reach the raid planner from the overview sync: if the overview shows a fleet flying back before it arrived, it counts as recalled. Once all fleets are recalled, the plan is cancelled and the claim released.',
      },
      {
        kind: 'new',
        de: 'Raid-Pläne lassen sich aus einer geteilten Kampfsimulation updaten: Der Verteidiger landet in den Simulator-Links, auch ohne Spionagebericht. Angreiferflotten werden nur angepasst, wenn sie eindeutig erkannt werden.',
        en: 'Raid plans can be updated from a shared battle simulation: the defender goes into the simulator links, even without a spy report. Attacker fleets are only adjusted when they are clearly recognised.',
      },
      {
        kind: 'fix',
        de: 'Raid-Pläne aus einem laufenden Angriff bleiben aktuell: Kommen später weitere Flotten in den Verband oder verschiebt sich die Ankunft, übernimmt der Plan das automatisch.',
        en: 'Raid plans made from a running attack stay up to date: if more fleets join the ACS later or the arrival moves, the plan picks it up automatically.',
      },
      {
        kind: 'new',
        de: 'Beuteabrechnungen können jetzt von allen Mitgliedern kommentiert werden. Wer in einer Abrechnung mitgeschrieben hat, wird über neue Kommentare benachrichtigt.',
        en: 'All members can now comment on loot settlements. Whoever wrote in a settlement is notified about new comments.',
      },
      {
        kind: 'fix',
        de: 'Online-Liste: Bei mehreren offenen Tabs oder Geräten zeigt der Hub jetzt den Tab, den das Mitglied gerade benutzt. Vorher konnte etwa ein vergessener Raid-Planer-Tab stehen bleiben. Wer 5 Minuten nichts tut, gilt als abwesend (gelber Punkt) und bekommt dann wieder Push- und Discord-Benachrichtigungen.',
        en: 'Online list: with several tabs or devices open, the hub now shows the tab the member is actually using. Before, a forgotten raid planner tab could stay shown. Whoever does nothing for 5 minutes counts as away (yellow dot) and gets push and Discord notifications again.',
      },
      {
        kind: 'new',
        de: 'Beuteabrechnung wie die AKS-Excel: Deut-Kosten (Flüge, Recycler, verlorene Schiffe) werden zuerst mit erbeutetem Deut ersetzt, nur was fehlt (z. B. nur Trümmerfeld) in Metall und Kristall. Übriges Deut ist Gewinn.',
        en: 'Loot settlement like the ACS spreadsheet: deuterium costs (flights, recyclers, lost ships) are paid back with captured deuterium first, only what is missing (e.g. debris only) in metal and crystal. Deuterium left over is profit.',
      },
      {
        kind: 'fix',
        de: 'Beuteabrechnung: Abrechnungen ohne Kosten der Teilnehmer, aber mit hoher Deuterium-Erstattung für Recycler-Helfer, werden wieder richtig berechnet.',
        en: 'Loot settlement: settlements without participant costs but with a large recycler deuterium refund for helpers are calculated correctly again.',
      },
      {
        kind: 'fix',
        de: 'In der Beuteabrechnung eingefügte Kampf- und Recyclingberichte bekommen die Spielzeit; „Aktualisieren“ übernimmt sie außerhalb deutscher Zeit nicht mehr doppelt.',
        en: 'Battle and recycling reports pasted into a loot settlement get the game time; "Update" no longer takes them in twice outside German time.',
      },
      {
        kind: 'fix',
        de: 'Beuterechner: Die vorgeschlagenen Beuteanteile berücksichtigen bereits eingetragene Beute anderer Flotten.',
        en: 'Loot calculator: the suggested loot shares take loot already entered for other fleets into account.',
      },
      {
        kind: 'fix',
        de: 'Flotten, die in der doppelten Stunde der Zeitumstellung (2–3 Uhr) eingefügt wurden, zeigen keine Stunde zu viel Flugzeit mehr.',
        en: 'Fleets pasted in the repeated hour of the clock change (2–3 am) no longer show an hour too much flight time.',
      },
      {
        kind: 'fix',
        de: 'Ankunftszeiten eingefügter Flotten stimmen jetzt auch bei der Zeitumstellung (vorher eine Stunde daneben).',
        en: 'Arrival times of pasted fleets are now right around the daylight saving switch too (before, an hour off).',
      },
    ],
  },
  {
    date: '2026-10-24',
    items: [
      {
        kind: 'fix',
        de: 'Ein als Text eingefügter Kampfbericht wird nicht mehr doppelt gespeichert, wenn derselbe Kampf später über den Link synchronisiert wird.',
        en: 'A battle report pasted as text is no longer saved twice when the same battle is synced from its link later.',
      },
      {
        kind: 'fix',
        de: 'Kampfberichte zeigen jetzt die Beute und die Koordinaten des Ziels und laufen mobil nicht mehr seitlich über. Ein über den Link gespeicherter Bericht wird beim Einfügen des vollständigen Texts um Koordinaten und Beute ergänzt.',
        en: 'Battle reports now show the loot and the target coordinates and no longer overflow sideways on mobile. A report saved from its link gets the coordinates and loot when you paste its full text.',
      },
      {
        kind: 'new',
        de: 'Links zum AKS-Beuterechner sind jetzt etwa viermal kürzer. Alte Links funktionieren weiter.',
        en: 'Links to the ACS loot calculator are now about four times shorter. Old links still work.',
      },
      {
        kind: 'fix',
        de: 'Beute abrechnen: Deut-Kosten (Flüge, Recycler, verlorene Schiffe) werden in Metall und Kristall ersetzt, erbeutetes Deut wird als Gewinn nach Anteil verteilt. Die Beute je Flotte kommt jetzt zuerst aus den Flottenrückkehr-Nachrichten (beim Nachrichten-Sync mit einfügen), sonst aus der Übersicht – dort zählt nur noch der Rückflug dieses Kampfs, nicht mehr ein späterer Raid aufs selbe Ziel –, sonst aus dem Laderaum laut Kampfbericht. Bestehende Abrechnungen mit „Neu aus Hub-Daten“ neu rechnen.',
        en: 'Settle loot: deuterium costs (flights, recyclers, lost ships) are paid back in metal and crystal, captured deuterium is profit and shared by the shares. The loot of each fleet now comes first from the fleet return messages (sync them with the messages), else from the overview – only the flight home of this battle, no longer a later raid on the same target –, else from the cargo space by the battle report. Recompute existing settlements with "Refill from hub data".',
      },
      {
        kind: 'new',
        de: 'Beute abrechnen: „Aktualisieren aus Hub-Daten“ übernimmt, was seitdem synchronisiert wurde (z. B. fehlende Recyclerberichte), ohne die Abrechnung neu anzufangen. Alles Eingetragene und Geänderte bleibt stehen.',
        en: 'Settle loot: "Update from hub data" takes what was synced since (e.g. missing recycling reports) without starting the settlement over. Everything entered or changed stays.',
      },
      {
        kind: 'new',
        de: 'Beute abrechnen und AKS-Beuterechner: Beim Recycling steht jetzt, wie groß das Trümmerfeld war, wie viel davon abgebaut wurde und was noch übrig ist. Ist das Feld leer, aber nicht alles von euch abgebaut, zeigt der Hub, wie viel andere geholt haben.',
        en: 'Settle loot and ACS loot calculator: the recycling now shows how big the debris field was, how much of it was recycled and what is left. If the field is empty but you did not recycle all of it, the hub shows how much others took.',
      },
      {
        kind: 'fix',
        de: 'Die Recycling-Tabelle passt jetzt auch auf dem Handy auf den Bildschirm.',
        en: 'The recycling table now fits on phone screens.',
      },
      {
        kind: 'new',
        de: 'Raid Planer, Abrechnungen: „Aus Kampfbericht anlegen“ rechnet auch Kämpfe ohne Plan ab. Kampfbericht einfügen, der Hub legt den Plan mit den Flotten der Mitglieder und ihren Startplaneten an, rechnet das Deut aus und öffnet die Abrechnung. Haben Mitglieder verteidigt, wird es ein Halten. Gibt es schon einen Plan für den Kampf, öffnet sich dieser.',
        en: 'Raid planner, settlements: "Create from battle report" settles battles without a plan too. Paste the battle report, the hub makes the plan with the members\u2019 fleets and their start planets, computes the deuterium and opens the settlement. If members defended, it becomes a hold. If the battle already has a plan, that one opens.',
      },
      {
        kind: 'new',
        de: 'Beute abrechnen: Recyclerberichte lassen sich einfügen, auch mehrere auf einmal, für eine wählbare Person. Recycling-Zeilen lassen sich entfernen.',
        en: 'Settle loot: recycling reports can be pasted, several at once too, for a chosen person. Recycling rows can be removed.',
      },
      {
        kind: 'new',
        de: 'AKS-Beuterechner: Recyclerberichte lassen sich einfügen, auch mehrere auf einmal. Jeder Bericht ergibt eine Recycling-Zeile mit Metall und Kristall für die gewählte Person.',
        en: 'ACS loot calculator: recycling reports can be pasted, several at once too. Each report adds a recycling row with metal and crystal for the chosen person.',
      },
      {
        kind: 'new',
        de: 'Raid Planer: Feindliche Angriffe lassen sich ausblenden, für die ganze Gruppe. Ausgeblendete Angriffe stehen in einem aufklappbaren Abschnitt am Ende der Seite und lassen sich dort wieder einblenden.',
        en: 'Raid planner: hostile attacks can be hidden, for the whole group. Hidden attacks are listed in a collapsible section at the end of the page and can be shown again from there.',
      },
      {
        kind: 'new',
        de: 'Raid Planer: neuer Reiter „Abrechnungen“ mit allen gestarteten und erledigten Angriffen und Halte-Aktionen, ob ein Kampfbericht da ist und wie viele Lieferungen schon erledigt sind. Halten wird jetzt wie ein AKS abgerechnet: Die Verteidiger teilen sich das Trümmerfeld, um ihre Verluste zu decken.',
        en: 'Raid planner: new tab "Settlements" with all launched and done attacks and holds, whether a battle report is there and how many deliveries are done. Holds are now settled like an ACS: the defenders share the debris to cover their losses.',
      },
      {
        kind: 'new',
        de: 'Benachrichtigung bei vollem Lager: Läuft Metall, Kristall oder Deuterium auf einem deiner Planeten voll, meldet das die Glocke, per Push und auf Discord. Der Hub rechnet die Produktion und ankommende Flotten seit deinem letzten Sync hoch. Monde zählen nicht, sie haben keine Produktion. Unter Konto lässt sich das für Push und Discord abschalten.',
        en: 'Full storage notifications: when metal, crystal or deuterium storage on one of your planets runs full, the bell, push and Discord tell you. The hub projects the production and arriving fleets since your last sync. Moons do not count, they have no production. Under Account it can be switched off for push and Discord.',
      },
      {
        kind: 'new',
        de: 'Kampfberichte lassen sich als Text synchronisieren: Kampfbericht im Spiel öffnen, alles kopieren und einfügen. Die Beute-Abrechnung übernimmt daraus Schiffe, Verluste und Beute; auf der Abrechnungsseite kann ein Kampfbericht auch direkt eingefügt werden.',
        en: 'Battle reports can be synced as text: open the battle report in the game, copy everything and paste it. The loot settlement takes ships, losses and loot from it; on the settlement page a battle report can also be pasted directly.',
      },
      {
        kind: 'new',
        de: 'Raid Planer: „Beute abrechnen“ bei gestarteten und erledigten Angriffen. Der Hub füllt Teilnehmer, Verluste, Beute, Recycling und Deut aus Kampfbericht, Flotten und Recyclingberichten selbst aus. Alle sehen, wer was bekommt und wer wem was schickt, und haken ihre Lieferungen ab. Helfer, die nur recycelt haben, behalten bis zu 20 % ihres Recyclings; ihr Deut kann auf Wunsch zusätzlich erstattet werden.',
        en: 'Raid planner: "Settle loot" on launched and done attacks. The hub fills in participants, losses, loot, recycling and deuterium from the battle report, fleets and recycling reports. Everyone sees who gets what and who sends what to whom, and ticks off their deliveries. Helpers who only recycled keep up to 20 % of what they recycled; their deuterium can be refunded on top if you like.',
      },
      {
        kind: 'new',
        de: 'Neues Tool bei den pr0game-Tools: der AKS-Beuterechner. Er ersetzt allen Teilnehmern eines AKS die verlorenen Schiffe, das Deuterium und die Raketen, teilt den Rest gleichmäßig oder nach eingesetzter Flotte auf und schlägt vor, wer wem was schickt – mit möglichst wenigen Flügen. Einfach den Kampfbericht einfügen, Recycler und Helfer ergänzen, fertig.',
        en: 'New in the pr0game tools: the ACS loot calculator. It pays every ACS participant back for lost ships, deuterium and missiles, splits the rest equally or by the fleet sent and suggests who sends what to whom, with as few flights as possible. Paste the battle report, add recyclers and helpers, done.',
      },
      {
        kind: 'new',
        de: 'Flotten-Benachrichtigung: Im Imperium hat jede deiner Flotten im Flug eine Glocke. Damit wirst du bei der Ankunft benachrichtigt – oder 1 bis 10 Minuten vorher, z. B. vor dem Einschlag eines Angriffs. So weißt du, wann deine Recycler zurück sind. Wird die Flotte zurückgerufen, entfällt die Benachrichtigung. Push und Discord lassen sich unter Konto dafür an- und abschalten.',
        en: 'Fleet notifications: in the Imperium each of your fleets in flight has a bell. It notifies you on arrival, or 1 to 10 minutes before, e.g. before an attack hits. That way you know when your recyclers are back. If the fleet is recalled, the notification is dropped. Push and Discord can be switched on and off for it under Account.',
      },
      {
        kind: 'new',
        de: 'Synchronisieren für andere: Beim Synchronisieren kannst du unter „Für“ ein Mitglied wählen, z. B. wenn es dir einen Recycling-Bericht geschickt hat. Die Daten zählen dann für dieses Mitglied. Ohne Auswahl synchronisierst du wie bisher für dich selbst.',
        en: 'Sync for others: when syncing you can pick a member under "For", e.g. when they sent you a recycling report. The data then counts for that member. Without a choice you sync for yourself as before.',
      },
      {
        kind: 'new',
        de: 'Raid Planer: Deine laufenden Angriffe und Verbände aus der Übersicht stehen oben, solange es keinen Plan dafür gibt. Nur du und die Teilnehmer des Verbands sehen sie. Mit „Planen“ wird daraus ein Plan mit den fliegenden Schiffen, den alle sehen. Flotten von Spielern ohne Hub-Konto kommen als Gastflotten mit in die Kampfsimulatoren.',
        en: 'Raid planner: your attacks and ACS attacks in flight from the overview are listed at the top as long as there is no plan for them. Only you and the participants of the ACS see them. "Plan" turns one into a plan with the ships flying that everyone sees. Fleets of players without a hub account go into the combat simulators as guest fleets.',
      },
      {
        kind: 'fix',
        de: 'Forschung: Kosten und Forschungszeiten stimmen mit einer echten Forschungs-Seite überein. Forschungen, die das Spiel mit „nutzlose ausblenden“ weglässt, behalten ihre richtige Stufe.',
        en: 'Research: costs and research times match a real research page. Research the game leaves out with "hide useless" keeps its correct level.',
      },
      {
        kind: 'new',
        de: '„Gebäude“ heißt jetzt „Bauen & Forschen“ und hat einen zweiten Tab für Forschungen: wie im Spiel siehst du pro Planet Stufe, Voraussetzungen, Kosten, fehlende Rohstoffe, wann es losgehen kann und die Forschungszeit mit Labor, Forschungsnetzwerk und TechnoDome. Auch hier gibt es die Glocke für eine Benachrichtigung. Die Forschungs-Seite aus dem Spiel kannst du jetzt ebenfalls synchronisieren. Im Menü steht der Punkt jetzt nach Statistik und Mein Imperium.',
        en: 'Buildings is now called Build & Research and has a second tab for research: like in the game you see per planet the level, requirements, costs, missing resources, when it can start and the research time with lab, research network and TechnoDome. The bell for a notification works here too. You can now also sync the research page from the game. In the menu it now comes after Statistics and My Empire.',
      },
      {
        kind: 'fix',
        de: 'Gebäude-Seite: Kosten und Bauzeiten stimmen jetzt aufs Ressourcen-Stück und auf die Sekunde mit dem Spiel überein. Der Aufhol-Bonus wird genau statt gerundet verwendet und nach einer neuen Statistik wie im Spiel neu berechnet.',
        en: 'Buildings page: costs and build times now match the game to the unit and the second. The catch-up bonus is used exactly instead of rounded and recalculated like in the game after a new statistics update.',
      },
      {
        kind: 'new',
        de: 'Gebäude-Seite: Ausgeblendete Gebäude werden jetzt in deinem Hub-Konto gespeichert und gelten auf allen Geräten. Forschungslabor, TechnoDome, Nanitenfabrik und Raumschiffwerft werden wie im Spiel als beschäftigt angezeigt, solange Forschung oder Werft laufen. Die Bauzeit berücksichtigt Roboter- und Nanitenfabrik, die noch in der Bauschleife sind.',
        en: 'Buildings page: hidden buildings are now kept in your hub account and apply on all devices. Research lab, TechnoDome, nanite factory and shipyard show as busy while research or the shipyard run, like in the game. Build times take robot and nanite factories still in the build queue into account.',
      },
      {
        kind: 'new',
        de: 'Gebäude-Seite: Gebäude, die dich nicht interessieren, kannst du ausblenden und jederzeit wieder einblenden. Dazu gibt es einen Namensfilter.',
        en: "Buildings page: hide buildings you don't care about and show them again any time. There is also a name filter.",
      },
      {
        kind: 'new',
        de: 'Neue Seite „Gebäude“: Für jeden deiner Planeten und Monde siehst du wie im Spiel Stufe, Voraussetzungen und Kosten der nächsten Stufe, dazu wie viele Rohstoffe fehlen und wann sie da sind – mit Produktion und Rohstoffen von Flotten, die noch ankommen. Mit der Glocke wirst du benachrichtigt (Hub, Push, Discord), sobald die nächste Stufe baubar ist. Grundlage ist dein Imperium oder die Gebäude-Seite aus dem Spiel, die du jetzt auch synchronisieren kannst.',
        en: "New \"Buildings\" page: for each of your planets and moons you see the level, requirements and cost of the next level like in the game, plus how many resources are missing and when they are there, counting production and resources of fleets still on their way. The bell notifies you (hub, push, Discord) as soon as the next level can be built. It uses your empire page or the game's buildings page, which you can now sync too.",
      },
      {
        kind: 'new',
        de: 'Raid-Planer: Fliegt eine Flotte laut Übersicht mit anderen Schiffen als geplant, zeigt der Plan sie an und übernimmt sie per Knopfdruck.',
        en: 'Raid planner: if the overview shows a fleet flying with other ships than planned, the plan shows them and takes them over at the press of a button.',
      },
      {
        kind: 'fix',
        de: 'Raid-Planer: Eine Verbandsflotte aus der Übersicht eines anderen Teilnehmers wird nur dem Mitglied zugeordnet, dem der Startplanet gehört.',
        en: "Raid planner: an ACS fleet from another participant's overview is only matched to the member who owns its starting planet.",
      },
      {
        kind: 'fix',
        de: 'Raid-Planer: Fliegt ein Verband, erkennt der Hub alle Plan-Flotten darin, sobald ein Teilnehmer seine Übersicht synchronisiert. Die Rückkehrzeit gestarteter Flotten stimmt jetzt, und statt der Startzeit steht bei ihnen klar die Ankunft.',
        en: 'Raid planner: once an ACS is flying, the hub recognizes all plan fleets in it as soon as one participant syncs their overview. The return time of launched fleets is right now, and they clearly show their arrival instead of a launch time.',
      },
      {
        kind: 'fix',
        de: 'Raid-Planer: Feindliche Angriffe bleiben nach dem Einschlag in der Liste, bis die Flotte spätestens zu Hause sein kann. So lässt sich ein Retime auch noch planen, wenn die Übersicht danach neu synchronisiert wurde.',
        en: 'Raid planner: hostile attacks stay in the list after the impact, until the fleet can be home at the latest. So a retime can still be planned after the overview was synced again.',
      },
      {
        kind: 'new',
        de: 'Raid-Planer: Halten-Pläne zeigen die Flotte auf dem angegriffenen Planeten. Sie ist aus dem Imperium vorausgefüllt und lässt sich ändern, etwa wenn Schiffe vor dem Einschlag weggeschickt werden. Die Kampfsimulatoren rechnen damit.',
        en: 'Raid planner: hold plans show the fleet on the attacked planet. It is filled in from the empire page and can be changed, e.g. when ships are sent away before the impact. The combat simulators use it.',
      },
      {
        kind: 'new',
        de: 'Raid-Planer: Auch Halten-Pläne haben jetzt Links zum Kampfsimulator und zu TrashSim. Die feindlichen Flotten greifen an, euer Planet und die eingetragenen Flotten verteidigen.',
        en: 'Raid planner: hold plans now have links to the combat simulator and TrashSim too. The enemy fleets attack, your planet and the planned fleets defend.',
      },
      {
        kind: 'fix',
        de: 'Flottenbewegungen: Recycler, die zu einem Mond zurückkehren, werden dem Mond zugeordnet statt einem Planeten.',
        en: 'Fleet movements: recyclers returning to a moon are now assigned to the moon instead of a planet.',
      },
      {
        kind: 'fix',
        de: 'Retime-Planer: Werden die Einstellungen des Universums (Entfernungen, Flottengeschwindigkeit) korrigiert, rechnen offene Retime-Pläne ihre Zielzeit automatisch neu.',
        en: 'Retime planner: when the universe settings (distances, fleet speed) are corrected, open retime plans recalculate their target time automatically.',
      },
      {
        kind: 'fix',
        de: 'Retime-Planer: Die Startzeiten passen wieder zur angezeigten Zielzeit. Verzögert der Gegner, wandert die Zielzeit mit, und weicht der Plan einmal ab, weist das Retime-Feld darauf hin und Speichern übernimmt die richtige Zeit.',
        en: 'Retime planner: launch times match the shown target time again. If the enemy delays, the target time moves along, and if the plan ever differs, the retime box points it out and saving applies the right time.',
      },
      {
        kind: 'fix',
        de: 'Kontoeinstellungen auf dem Handy: Die Seite passt wieder auf den Bildschirm, die untere Leiste bleibt an ihrem Platz.',
        en: 'Account settings on your phone: the page fits the screen again and the bottom bar stays in place.',
      },
    ],
  },
  {
    date: '2026-10-23',
    items: [
      {
        kind: 'new',
        de: 'Discord-Benachrichtigungen: Unter Konto kannst du einen eigenen Discord-Webhook eintragen und wählen, was dort ankommt. Allianz-Admins können zusätzlich einen Allianz-Kanal einrichten, der Angriffe auf Mitglieder, neue Raid-Pläne und Starttermine meldet und Betroffene erwähnt.',
        en: 'Discord notifications: under Account you can add your own Discord webhook and choose what arrives there. Alliance admins can also set up an alliance channel that reports attacks on members, new raid plans and launch times and mentions those affected.',
      },
      {
        kind: 'new',
        de: 'Push-Benachrichtigungen: Der Hub meldet Angriffe, Einladungen, neue Kommentare und deine Starttermine auch, wenn er nicht offen ist – am PC und auf dem Handy. Einschalten und auswählen, was gemeldet wird, unter Konto.',
        en: 'Push notifications: the hub tells you about attacks, invitations, new comments and your launch times even when it is not open, on your computer and your phone. Switch it on and choose what to get under Account.',
      },
      {
        kind: 'new',
        de: 'Glocke: zeigt jetzt auch neue Kommentare in Threads, in denen du geschrieben hast, und erinnert eine Stunde vorher an den Start deiner Flotten im Raid-Planer.',
        en: 'Bell: now also shows new comments in threads you wrote in, and reminds you an hour ahead of launching your fleets in the raid planner.',
      },
      {
        kind: 'new',
        de: 'Raid-Planer: Antriebe lassen sich pro Flotte von Hand eintragen. Ohne Imperium-Seite kommen Planeten, Schiffe und Antriebe eines Mitglieds jetzt aus den Spionageberichten. Einladen kann jetzt jeder, die Glocke zeigt, wer eingeladen hat.',
        en: 'Raid planner: drives can be entered per fleet by hand. Without an empire page, a member\'s planets, ships and drives now come from the spy reports. Anyone can now invite, and the bell shows who sent the invitation.',
      },
      {
        kind: 'new',
        de: 'Raid-Planer: Wer eine Flotte im Plan hat, kann jetzt auch die Flotten der anderen eintragen und ändern, etwa für Mitglieder, die gerade nicht da sind oder kein Konto haben. Ohne Imperium-Seite lässt sich der Startplanet von Hand eingeben.',
        en: "Raid planner: anyone with a fleet in a plan can now enter and change the other fleets too, e.g. for members who are away or have no account. Without an empire page the start planet can be typed in.",
      },
      {
        kind: 'new',
        de: 'Schönere Datums- und Zeitfelder am Desktop, im Format des Hubs statt des Browsers (z. B. 23.10.2026 statt 10/23/2026). Unter Konto lässt sich das Datumsformat wählen; am Handy bleiben die gewohnten Felder des Geräts.',
        en: "Nicer date and time fields on desktop, in the hub's format instead of the browser's (e.g. 23/10/2026 instead of 10/23/2026). The date format can be chosen under Account; on mobile the device's usual fields stay.",
      },
      {
        kind: 'new',
        de: 'Einladungen im Raid-Planer erscheinen jetzt in der Glocke (blau, weniger dringend als Angriffe). Ein Klick öffnet den Plan.',
        en: 'Raid planner invitations now show up in the bell (blue, less urgent than attacks). A click opens the plan.',
      },
      {
        kind: 'fix',
        de: 'Phalanx: Kopierte Phalanx-Ergebnisse werden jetzt richtig gelesen. Im normalen Sync werden sie nicht mehr als eigene Flotten gespeichert, sondern mit Hinweis auf „Phalanx einfügen“ im Raid-Planer abgewiesen.',
        en: 'Phalanx: copied phalanx results are now read correctly. The normal sync no longer stores them as your own fleets but points to "Paste phalanx" in the raid planner.',
      },
      {
        kind: 'new',
        de: 'Unter Konto kannst du persönliche API-Tokens anlegen (nur Lesen) mit denselben Allianz-Daten wie in der Oberfläche. OpenAPI-Beschreibung unter /hub/api/openapi.json.',
        en: 'Under Account you can create personal read-only API tokens with the same alliance data as the web app. OpenAPI description at /hub/api/openapi.json.',
      },
      {
        kind: 'new',
        de: 'Allianz-Admins können für Mitglieder mit Konto einen Passwort-Link erzeugen (in der Mitglieder-Tabelle). Damit lässt sich ein neues Passwort setzen, wenn das alte vergessen ist.',
        en: 'Alliance admins can create a password link for members who already have an account (in the members table). It lets them set a new password when the old one was forgotten.',
      },
      {
        kind: 'new',
        de: 'Unter Konto kannst du den Online-Status abschalten: Du erscheinst dann für andere als offline.',
        en: 'Under Account you can turn off your online status: you then appear offline to others.',
      },
      {
        kind: 'fix',
        de: 'Administration: Claim-Links nur noch in der Mitglieder-Tabelle (beim Anlegen automatisch). Allgemeine Einladungslinks entfallen. Globale Admins heißen „Admin“; die Allianz-Rolle wählst du nur zwischen Mitglied und Allianz-Admin.',
        en: 'Administration: claim links only in the members table (created when you add someone). Generic invite links are gone. Global admins show as "Admin"; alliance role is member or alliance admin only.',
      },
      {
        kind: 'new',
        de: 'Allianz-Admins können Mitglieder per Ingame-Namen anlegen, auch ohne Hub-Konto. Ein Claim-Link lässt sie sich später registrieren oder ein bestehendes Konto übernimmt den Eintrag.',
        en: 'Alliance admins can add members by in-game name even without a hub account. A claim link lets them register later, or an existing account can take over the entry.',
      },
      {
        kind: 'new',
        de: 'Raid-Planer: Pläne lassen sich einklappen (mit Kurzzeile: Zielzeit, Flotten, dein Start), Erklärungen stehen jetzt hinter i-Symbolen, und auf dem Handy ist ein Plan aufgeräumter (Startzeit gleich unter dem Mitglied).',
        en: 'Raid planner: plans can be collapsed (with a summary: target time, fleets, your launch), explanations sit behind info icons, and a plan is tidier on the phone (launch right below the member).',
      },
      {
        kind: 'new',
        de: 'Rollen: Allianz-Admins heißen jetzt auch so. In der Online-Liste erscheinen globale Admins hellblau und Allianz-Admins grün. Sync-Historie, Spieler zusammenführen und Aktivitätslog nachfüllen gibt es nur noch für globale Admins; Allianz-Admins verwalten ihre Allianz, Mitglieder und Einladungen.',
        en: 'Roles: alliance admins are now called that. In the online list global admins show in light blue and alliance admins in green. Sync history, merging players and backfilling the activity log are left to global admins; alliance admins manage their alliance, members and invites.',
      },
      {
        kind: 'new',
        de: 'Raid-Planer: Neben „Retime planen“ gibt es bei feindlichen Angriffen „Halten planen“. Die Halteflotten landen standardmäßig 1 Sekunde vor dem Einschlag, jede für sich, und die Zeit folgt einer Verzögerung des Gegners.',
        en: 'Raid planner: next to "Plan retime", hostile attacks now offer "Plan hold". Hold fleets land 1 second before the impact by default, each on its own, and the time follows a delay of the enemy.',
      },
      {
        kind: 'new',
        de: 'Raid-Planer: „Phalanx einfügen“ übernimmt die Angriffe aus einem Phalanx-Ergebnis in die Liste der feindlichen Angriffe, darauf lassen sich Retime oder Halten planen. Zeigt die Phalanx die Rückkehr (der gescannte Spieler greift selbst an), gilt sie direkt.',
        en: 'Raid planner: "Paste phalanx" takes the attacks of a phalanx result into the list of hostile attacks, to plan a retime or a hold on them. If the phalanx shows the return (the scanned player attacks), it counts directly.',
      },
      {
        kind: 'new',
        de: 'Menü: Beim Raid-Planer steht, wie viele Pläne gerade in Planung (grau) und gestartet (grün) sind.',
        en: 'Menu: the raid planner shows how many plans are being planned (grey) and launched (green).',
      },
      {
        kind: 'new',
        de: 'Raid-Planer: Sind die Koordinaten eines Plans noch offen, können Ersteller und alle Teilnehmer (auch eingeladene) sie mit einem Klick auf „Koordinaten noch offen“ eintragen.',
        en: 'Raid planner: when a plan\'s coordinates are still open, the creator and every participant (also invited ones) can fill them in with a click on "Coordinates not known yet".',
      },
      {
        kind: 'new',
        de: 'Raid-Planer: Auch TrashSim bekommt jetzt alle Flotten des Plans mit (mit Forschung, Start und Geschwindigkeit).',
        en: 'Raid planner: TrashSim now also gets all fleets of the plan (with research, start and speed).',
      },
      {
        kind: 'new',
        de: 'Raid-Planer: Der Simulator im Spiel bekommt jetzt auch alle Flotten des Plans mit (je Flotte ein Slot, mit Waffen, Schild und Panzerung).',
        en: 'Raid planner: the simulator in the game now also gets all fleets of the plan (one slot per fleet, with weapons, shields and armour).',
      },
      {
        kind: 'new',
        de: 'Raid-Planer: Links zum Simulator im Spiel und zu TrashSim mit dem neuesten Spionagebericht des Ziels. Auch der Spionage-Verlauf verlinkt jetzt TrashSim.',
        en: "Raid planner: links to the simulator in the game and to TrashSim with the target's newest spy report. The spy history now links TrashSim too.",
      },
      {
        kind: 'new',
        de: 'Raid-Planer: Taucht deine Flotte in deiner eingefügten Übersicht auf dem Weg zum Ziel auf, gilt sie als gestartet, und die Tabelle zeigt ihre echte Ankunft im Vergleich zur Zielzeit.',
        en: 'Raid planner: once your pasted overview shows your fleet on its way to the target, it counts as launched, and the table shows its real arrival against the target time.',
      },
      {
        kind: 'new',
        de: 'Retime: Verschwindet ein Angriff vor dem Einschlag aus der Übersicht des Angegriffenen, schlägt der Hub das Zeitfenster als Rückruf vor (ein Klick übernimmt es).',
        en: "Retime: when an attack vanishes from the attacked member's overview before the impact, the hub suggests that time window as a recall (one click takes it over).",
      },
      {
        kind: 'new',
        de: 'Raid-Planer: Flotten und das Retime-Panel öffnen sich mit allen Werten im Flugzeitrechner.',
        en: 'Raid planner: fleets and the retime panel open in the flight calculator with all their values.',
      },
      {
        kind: 'new',
        de: 'Retime: Der Puffer nach der Rückkehr des Gegners steht standardmäßig auf 1 Sekunde, und der Hub zeigt, wie gut der Retime ist (bis 1 s gut, 2–3 s schlecht, ab 4 s sehr schlecht).',
        en: "Retime: the buffer after the enemy's return defaults to 1 second, and the hub shows how good the retime is (up to 1 s good, 2-3 s poor, from 4 s very poor).",
      },
      {
        kind: 'new',
        de: 'Raid-Planer: Die Geschwindigkeit einer Flotte lässt sich direkt in der Tabelle umstellen, ohne „Bearbeiten“.',
        en: 'Raid planner: the speed of a fleet can be changed right in the table, without "Edit".',
      },
      {
        kind: 'fix',
        de: 'Flotten: Bei feindlichen Angriffen steht jetzt der Spieler dabei (aus der Galaxie, das Spiel nennt ihn nicht), ein Verbandsangriff ist in der Flottenliste eine aufklappbare Zeile mit allen Schiffen, Schiffszahlen stehen voll aus. Uhrzeiten überall im 24-Stunden-Format.',
        en: 'Fleets: hostile attacks now show the player (from the galaxy data, the game names none), an ACS attack is one row in the fleet list that opens to its fleets, with all ships, and ship amounts are shown in full. Times everywhere in 24 hours.',
      },
      {
        kind: 'new',
        de: 'Allianz: Unter den Flottenbewegungen gibt es jetzt ebenfalls den aufklappbaren Verlauf der letzten 12 Stunden. In den Kontoeinstellungen lässt sich unter „Flottenbewegungen teilen“ abschalten, dass die anderen deine Historie sehen.',
        en: 'Alliance: the fleet movements now also have the collapsible history of the last 12 hours. Under "Share fleet movements" in the account settings you can stop the others from seeing your history.',
      },
      {
        kind: 'new',
        de: 'Raid-Planer – Retime: Feindliche Angriffe auf Mitglieder stehen oben im Raid-Planer. „Retime planen“ legt einen Plan auf den Herkunftsplaneten an; für jede Geschwindigkeit zeigt der Hub, wann die Gegnerflotte wieder zu Hause ist. Abflug- und Rückrufzeitraum, Antriebe und Puffer grenzen das ein, alle Teilnehmer können sie ändern. Die gewählte Rückkehr plus Puffer wird die Zielzeit, die Startzeiten folgen.',
        en: 'Raid planner – retime: hostile attacks on members are listed on top of the raid planner. "Plan retime" creates a plan on the origin; for every speed the hub shows when the enemy fleet is back home. Departure and recall window, drives and buffer narrow it down, every participant can change them. The chosen return plus the buffer becomes the target time, and the launch times follow.',
      },
      {
        kind: 'new',
        de: 'Imperium: Unter den Flottenbewegungen gibt es einen aufklappbaren Verlauf mit den Flotten der letzten 12 Stunden, die schon angekommen sind.',
        en: 'Empire: below the fleet movements there is a collapsible history of the fleets that arrived in the last 12 hours.',
      },
      {
        kind: 'fix',
        de: 'Imperium und Allianz: Die Seiten wurden jede Sekunde komplett neu aufgebaut, wodurch offene Auswahllisten, Tooltips und markierter Text flackerten oder verschwanden. Jetzt laufen nur noch die Ressourcen und Countdowns selbst weiter.',
        en: 'Empire and alliance: the pages were rebuilt completely every second, so open drop-downs, tooltips and selected text flickered or got lost. Now only the resources and countdowns themselves keep ticking.',
      },
      {
        kind: 'new',
        de: 'Admin: Allianzen lassen sich umbenennen, Mitglieder- und Synchronisationsliste sind sortierbar und auf dem Handy besser lesbar. Niemand kann sich selbst oder den Hub-Inhaber aus einer Allianz entfernen.',
        en: 'Admin: alliances can be renamed, the member and sync lists are sortable and easier to read on phones. Nobody can remove themselves or the hub owner from an alliance.',
      },
      {
        kind: 'fix',
        de: 'Raid-Planer: In den Auswahllisten sprang die Markierung jede Sekunde nach oben, solange die Liste offen war.',
        en: 'Raid planner: in the drop-down lists the highlight jumped back to the top every second while the list was open.',
      },
      {
        kind: 'new',
        de: 'Admin: Die Liste der Synchronisationen zeigt wieder, was jeweils synchronisiert wurde, etwa die Top-Spieler einer Statistik oder die Planeten eines Imperiums.',
        en: 'Admin: the list of syncs shows again what each one contained, e.g. the top players of a statistics page or the planets of an empire page.',
      },
      {
        kind: 'new',
        de: 'Raid-Planer: Schiffe für die eigene Flotte kommen vom Startplanet oder aus allen eigenen Schiffen (auch solche, die du erst noch dorthin verlegst) und werden gleich mit der Höchstzahl eingetragen; die Zahl lässt sich ändern.',
        en: 'Raid planner: ships for your fleet come from the start planet or from all your ships (also those you still have to move there) and are added with the maximum right away; the amount can be changed.',
      },
      {
        kind: 'fix',
        de: 'Auch Spionageberichte, Spionage-Warnungen, Nachrichten, Flottenbewegungen, Übersicht, Ruhmeshalle und Kampfberichte aus einem anderen Universum werden erkannt und abgelehnt. Admins sehen jede Synchronisation in einer Liste und können sie nach einer Vorschau neu einlesen oder samt ihrer Daten löschen.',
        en: 'Spy reports, espionage warnings, messages, fleet movements, overview, battle hall and combat reports from another universe are recognised and rejected too. Admins see every sync in one list and can read it again or delete it with its data after a preview.',
      },
      {
        kind: 'new',
        de: 'Raid-Planer: Ein Plan kann mit einem Spieler und einem ungefähren Termin beginnen (nur Tag oder ca. Uhrzeit); Koordinaten (aus den bekannten Planeten des Spielers) und die genaue Einschlagszeit trägst du nach, sobald sie feststehen. Beim Hinzufügen der eigenen Flotte zeigt die Auswahl nur Schiffe, die auf dem Startplanet stehen, und „max“ übernimmt alle eines Typs.',
        en: 'Raid planner: a plan can start with a player and a rough date (just the day or around a time); add the coordinates (from the player\'s known planets) and the exact impact once they are known. When adding your fleet, the list only shows ships on the start planet, and "max" takes all of a type.',
      },
      {
        kind: 'fix',
        de: 'Auch Imperium-Seiten aus einem anderen Universum werden jetzt erkannt und abgelehnt. Admins können falsch synchronisierte Imperium-Seiten wieder entfernen.',
        en: 'Empire pages from another universe are now recognised and rejected too. Admins can remove wrongly synced empire pages again.',
      },
      {
        kind: 'new',
        de: 'Admin: Statistik-Stände, die im falschen Universum gelandet sind, lassen sich nach einer Vorschau samt der dadurch angelegten Spieler wieder entfernen.',
        en: 'Admin: statistics that ended up in the wrong universe can be removed again after a preview, together with the players they brought in.',
      },
      {
        kind: 'fix',
        de: 'Seiten aus einem anderen Universum werden beim Synchronisieren abgelehnt, statt im falschen Universum zu landen – auch als reiner Text: Der Hub vergleicht Statistik und Galaxie mit den bekannten Spielern und Planeten. Beim Wechsel des Universums kann nichts mehr im vorherigen gespeichert werden.',
        en: 'Pages from another universe are rejected when syncing instead of ending up in the wrong universe, plain text included: the hub compares statistics and galaxy views with the known players and planets. Switching universes can no longer save anything into the previous one.',
      },
      {
        kind: 'new',
        de: 'Raid-Planer: Eigene Angriffe solo oder als Verband planen, die auf die Sekunde landen. Jedes Mitglied trägt seine Flotte ein (Startplanet und Schiffe aus der eigenen Imperium-Seite), der Hub zeigt Startzeiten mit Countdown, den Anführer, Verzögerungen und die Verbandsgrenzen; alle sehen Änderungen sofort. Im Aktionen-Menü eines Ziels: „Angriff planen“. „Raids“ heißt jetzt „Raid-Statistiken“.',
        en: 'Raid planner: plan own attacks, solo or as ACS, that land at the second. Every member adds their fleet (start planet and ships from their empire page); the hub shows launch times with countdown, the lead, delays and the ACS limits, and everyone sees changes at once. In the action menu of a target: "Plan attack". "Raids" is now called "Raid statistics".',
      },
      {
        kind: 'new',
        de: 'Neuigkeiten: Diese Seite unter Konto zeigt, was es Neues im Hub gibt und was behoben wurde.',
        en: "What's new: this page under Account shows the hub's new features and fixes.",
      },
      {
        kind: 'new',
        de: 'Ingame-Nachrichten: Spielernachrichten lassen sich wie Berichte synchronisieren und stehen auf der neuen Seite „Ingame-Nachrichten“. Ob die Allianz deine Nachrichten sieht, stellst du im Konto ein (standardmäßig aus); einzelne Nachrichten kannst du gezielt teilen oder zurückhalten.',
        en: 'In-game messages: player messages can be synced like reports and are listed on the new page "In-game messages". Whether the alliance sees your messages is set in your account (off by default); single messages can be shared or kept private.',
      },
      {
        kind: 'new',
        de: 'Ingame-Nachrichten als Unterhaltungen: alle Nachrichten mit einem Spieler in einer Chat-Ansicht, auch nach Umbenennungen. Spieler der eigenen Allianz blau, andere orange; ein Profil-Symbol öffnet den Spieler, und in den Spielerdetails führt ein Link zu den Nachrichten mit ihm.',
        en: 'In-game messages as conversations: all messages with a player in one chat view, also across renames. Players of your own alliance in blue, others in orange; a profile icon opens the player, and the player details link to the messages with them.',
      },
      {
        kind: 'new',
        de: 'Benachrichtigungen: Die Glocke neben dem Hub-Namen meldet feindliche Flotten, die auf ein Mitglied zufliegen, mit Ankunft und Countdown. Solange Angriffe laufen, wird sie rot und der Menüpunkt „Flotten“ zeigt „⚔ n“.',
        en: 'Notifications: the bell next to the hub name reports hostile fleets heading for a member, with arrival and countdown. While attacks are on their way it turns red and the "Fleet" menu entry shows "⚔ n".',
      },
      {
        kind: 'new',
        de: 'Flottenbewegungen: Die Ereignisse der Spielübersicht lassen sich synchronisieren. „Mein Imperium“ zeigt deine Flotten im Flug, die Allianz-Flottenseite die aller Mitglieder (eigener Tab, als Tabelle, filterbar nach Mitglied).',
        en: 'Fleet movements: the events of the game overview can be synced. "My empire" shows your fleets in flight, the alliance fleet page those of all members (own tab, as a table, filterable by member).',
      },
      {
        kind: 'new',
        de: 'Flotten-Freigabe im Konto: Du entscheidest, ob und welche deiner Flottenbewegungen (Angriff, Transport, Expedition …) die anderen sehen.',
        en: 'Fleet sharing in your account: you decide whether and which of your fleet movements (attack, transport, expedition …) the others see.',
      },
      {
        kind: 'new',
        de: 'Allianzseiten (Planeten, Flotten, Forschung) zeigen auch Mitglieder ohne Imperium-Sync und Spieler der Ingame-Allianz, ergänzt aus den Spionageberichten.',
        en: "Alliance pages (planets, fleet, research) also show members who don't sync their empire and players of the in-game alliance, filled in from spy reports.",
      },
      {
        kind: 'new',
        de: 'Kontoeinstellungen übersichtlicher: Karten über die ganze Breite, Erklärungen als Info-Symbol.',
        en: 'Clearer account settings: cards over the full width, explanations as info icons.',
      },
      {
        kind: 'fix',
        de: 'Feindliche Angriffe und Verbandsangriffe auf Mitglieder wurden teils als fremde Flotte erkannt, und weitere Flotten eines Verbands fehlten.',
        en: 'Hostile attacks and ACS attacks on members were partly taken for foreign fleets, and further fleets of an ACS were missing.',
      },
      {
        kind: 'fix',
        de: 'Kein Alarm mehr bei „Angriffen“ von Spielern der eigenen Allianz (z. B. Mondversuche oder Saven).',
        en: 'No more alarm for "attacks" by players of your own alliance (e.g. moon attempts or saving).',
      },
      {
        kind: 'fix',
        de: 'Fremde Flotten auf ein Mitglied sind immer sichtbar, auch wenn es seine eigenen Flotten nicht teilt.',
        en: "Foreign fleets heading for a member are always visible, also when the member doesn't share their own fleets.",
      },
      {
        kind: 'fix',
        de: 'Übersicht: Ein Statistik-Update außerhalb der 6-Stunden-Zeiten ging in den Δ-Spalten verloren.',
        en: 'Overview: a statistics update off the 6-hour times was lost in the Δ columns.',
      },
      {
        kind: 'fix',
        de: 'In Spielernachrichten zitierte Berichte zählen nicht mehr als echte Berichte.',
        en: 'Reports quoted in player messages no longer count as real reports.',
      },
      {
        kind: 'fix',
        de: 'Die Benachrichtigungsliste wurde von den ⓘ-Symbolen der Seite überdeckt.',
        en: "The notification list was covered by the page's ⓘ icons.",
      },
    ],
  },
  {
    date: '2026-10-22',
    items: [
      {
        kind: 'new',
        de: 'Live-Updates: Was ein Mitglied synchronisiert, erscheint ohne F5 in allen offenen Hub-Tabs der Allianz, mit einem Hinweis, wer was synchronisiert hat (im Konto abschaltbar).',
        en: 'Live updates: what a member syncs appears in all open hub tabs of the alliance without F5, with a hint who synced what (can be turned off in your account).',
      },
      {
        kind: 'new',
        de: 'Anwesenheit: Die Seitenleiste zeigt, wer aus der Allianz gerade im Hub ist und welche Seite, welches System oder welchen Spieler er ansieht.',
        en: 'Presence: the sidebar shows who of the alliance is in the hub right now and which page, system or player they are looking at.',
      },
      {
        kind: 'new',
        de: 'Ziele reservieren: Planeten und Monde lassen sich für 30 Minuten bis 24 Stunden zum Farmen, Angreifen oder Spionieren reservieren, damit niemand doppelt fliegt. Neue Seite „Ziele“ mit allen Reservierungen.',
        en: 'Target claims: planets and moons can be claimed for 30 minutes up to 24 hours for farming, attacking or spying, so nobody flies twice. New page "Targets" with all claims.',
      },
      {
        kind: 'new',
        de: 'Kommentare: Die Allianz kann über Spieler, Planeten und Monde diskutieren; neue Kommentare erscheinen live.',
        en: 'Comments: the alliance can discuss players, planets and moons; new comments appear live.',
      },
      {
        kind: 'new',
        de: 'Mein Imperium: Live-Punkte inklusive Flotten im Flug und der Aufholbonus (aus der Spielübersicht und live berechnet).',
        en: 'My empire: live points including fleets in flight and the catch-up bonus (from the game overview and calculated live).',
      },
      {
        kind: 'new',
        de: 'Handy-Ansicht: Tab-Leiste unten, Menü als Ausklapp-Leiste, Schnell-Sync aus der Zwischenablage, Galaxie zum Wischen und Karten statt breiter Tabellen auf allen Seiten.',
        en: 'Phone layout: tab bar at the bottom, menu as a drawer, quick sync from the clipboard, swipeable galaxy and cards instead of wide tables on all pages.',
      },
      {
        kind: 'new',
        de: 'Sync: Galaxieansicht und Spielübersicht gehen auch als kopierter Text (ohne HTML, z. B. am Handy); die Vorschau erscheint automatisch, der Schnell-Sync hat einen Serienmodus für die nächste Seite.',
        en: 'Sync: galaxy view and game overview also work as copied text (no HTML needed, e.g. on a phone); the preview appears by itself, quick sync has a series mode for the next page.',
      },
      {
        kind: 'new',
        de: 'Übersicht: Alle bekannten Spieler werden immer gelistet, die Δ-Spalten folgen dem 6-Stunden-Raster der Statistik wie im FF-Hub, und große Listen laden deutlich schneller.',
        en: 'Overview: all known players are always listed, the Δ columns follow the 6-hour statistics grid like in the FF-Hub, and large lists load much faster.',
      },
      {
        kind: 'new',
        de: 'Hub auf Deutsch und Englisch, die Sprache stellst du im Konto ein.',
        en: 'Hub in German and English, the language is set in your account.',
      },
      {
        kind: 'new',
        de: 'Admin- und Benutzereinstellungen öffnen innerhalb des Universums, das Menü bleibt sichtbar.',
        en: 'Admin and user settings open inside the universe, the menu stays visible.',
      },
      {
        kind: 'new',
        de: 'Flugrechner mit dem Schweren Kreuzer.',
        en: 'Flight calculator with the Schwerer Kreuzer.',
      },
      {
        kind: 'fix',
        de: 'Neuere Schiffe (Schwerer Kreuzer, Sturmtransporter, Optimierter Recycler, Behemoth, Void Titan) zählten 0 Punkte; der Schwere Jäger hat die Kosten aus dem Spiel.',
        en: 'Newer ships (Schwerer Kreuzer, Sturmtransporter, Optimierter Recycler, Behemoth, Void Titan) counted 0 points; the Schwerer Jäger has the costs from the game.',
      },
      {
        kind: 'fix',
        de: 'Live-Punkte im Imperium: Schiffe fehlten nach einem Statistik-Sync oder wenn die Flotte unterwegs war, und der Aufholbonus wurde in manchen Universen nur halb so groß angezeigt.',
        en: 'Live points in the empire: ships were missing after a statistics sync or when the fleet was in flight, and the catch-up bonus showed only half its size in some universes.',
      },
      {
        kind: 'fix',
        de: 'Doppelt synchronisierte Berichte (einmal HTML, einmal Text) zählen nur noch einmal, z. B. im Expo-Deck und bei den Raids.',
        en: 'Reports synced twice (once as HTML, once as text) count only once, e.g. in the expedition deck and the raids.',
      },
      {
        kind: 'fix',
        de: 'Ein später synchronisierter älterer Spionagebericht ändert Besitzer und Name eines Planeten nicht mehr.',
        en: "An older spy report synced later no longer changes a planet's owner and name.",
      },
      {
        kind: 'fix',
        de: 'Spieler, die nur als „Spieler #123“ bekannt waren, bekommen mit dem nächsten Sync ihren echten Namen.',
        en: 'Players only known as "Player #123" get their real name with the next sync.',
      },
      {
        kind: 'fix',
        de: 'Beim schnellen Blättern (Galaxie, Imperium, Spieler …) überschrieb keine ältere Antwort mehr die aktuelle Anzeige; Ladefehler werden angezeigt.',
        en: 'When paging quickly (galaxy, empire, players …) an older answer no longer overwrites the current view; loading errors are shown.',
      },
      {
        kind: 'fix',
        de: 'Übersicht: Geleerte Punkte-Filter blendeten weiterhin Spieler aus.',
        en: 'Overview: cleared points filters kept hiding players.',
      },
      {
        kind: 'fix',
        de: 'Battle Hall: Kämpfe, in denen der Angreifer in der ersten Runde abgeschossen wurde, halten das Archiv nicht mehr an; ein nicht erreichbares Universum bremst die anderen nicht mehr.',
        en: 'Battle hall: fights where the attacker was shot down in the first round no longer stop the archive; an unreachable universe no longer holds up the others.',
      },
      {
        kind: 'fix',
        de: 'Spionageberichte werden auch bei abweichender Groß-/Kleinschreibung des Namens gefunden.',
        en: 'Spy reports are also found when the name differs in upper/lower case.',
      },
      {
        kind: 'fix',
        de: 'Raids und Expeditionen werden pro Mitglied gezählt, nicht pro Anzeigename.',
        en: 'Raids and expeditions are counted per member, not per display name.',
      },
      {
        kind: 'fix',
        de: 'Eine gespeicherte Allianz, in der man nicht mehr ist, sperrt das Universum nicht mehr; der letzte Admin einer Allianz kann nicht entfernt werden.',
        en: 'A stored alliance you are no longer a member of no longer locks the universe; the last admin of an alliance cannot be removed.',
      },
    ],
  },
  {
    date: '2026-10-21',
    items: [
      {
        kind: 'new',
        de: 'Start des pr0game Hub: Statistiken, Nachrichten, Galaxie, Imperium, Spielübersicht und Battle Hall synchronisieren; Übersicht, Mein Imperium, Galaxie, Aktivität, Allianz, Spionageberichte, Raids, Expeditionen, Expo-Deck und Battle Hall.',
        en: 'Launch of the pr0game Hub: sync statistics, messages, galaxy, empire, game overview and battle hall; overview, my empire, galaxy, activity, alliance, spy reports, raids, expeditions, expedition deck and battle hall.',
      },
      {
        kind: 'new',
        de: 'Neues Menü mit Symbolen, „Einfügen“ heißt jetzt „Synchronisieren“; Statistik-Seite, universe.json-Download und Benutzername ändern.',
        en: 'New menu with icons, "Paste" is now "Sync"; statistics page, universe.json download and changing your username.',
      },
    ],
  },
];
