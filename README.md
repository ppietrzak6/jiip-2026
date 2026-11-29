# Architektura systemu UNIK (model C4)

Diagramy wykonane w notacji [C4](https://c4model.com) w draw.io.

| Plik | Do czego służy |
|---|---|
| `c4-unik.drawio` | Wszystkie 4 diagramy jako strony jednego pliku draw.io (edycja) |
| `c4-*.drawio.svg` | Pojedyncze diagramy: GitHub pokazuje je jako obraz, a draw.io otwiera je do edycji |
| `c4-*.png` | Obrazy do wklejenia np. do Worda |

**Edycja:** otwórz plik na <https://app.diagrams.net> (*File → Open from → Device* albo *GitHub*) lub w aplikacji draw.io Desktop. W VS Code działa rozszerzenie *Draw.io Integration*.

## Poziom 1. Diagram kontekstu

Kto korzysta z systemu i z jakimi systemami zewnętrznymi on współpracuje.

![Diagram kontekstu](c4-1-kontekst.drawio.svg)

## Poziom 2. Diagram kontenerów

Z jakich uruchamialnych części składa się system i jak się komunikują: gra i brama micro:bit, aplikacja WWW oraz usługi Supabase.

![Diagram kontenerów](c4-2-kontenery.drawio.svg)

## Poziom 3. Diagram komponentów aplikacji WWW

Z jakich części składa się kod strony `index.html`.

![Diagram komponentów](c4-3-komponenty-www.drawio.svg)

## Diagram wdrożenia

Gdzie działają poszczególne kontenery i jakimi kanałami się łączą.

![Diagram wdrożenia](c4-4-wdrozenie.drawio.svg)
