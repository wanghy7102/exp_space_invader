"""Build the original Flight Deck pixel font with FontTools.

Run from any directory with Python and fonttools installed. The packed digits
describe five occupied or empty columns per row, with the leftmost bit first.
"""

from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen


GLYPHS = {
    "A": (14, 17, 17, 31, 17, 17, 17),
    "B": (30, 17, 17, 30, 17, 17, 30),
    "C": (15, 16, 16, 16, 16, 16, 15),
    "D": (30, 17, 17, 17, 17, 17, 30),
    "E": (31, 16, 16, 30, 16, 16, 31),
    "F": (31, 16, 16, 30, 16, 16, 16),
    "G": (15, 16, 16, 23, 17, 17, 15),
    "H": (17, 17, 17, 31, 17, 17, 17),
    "I": (14, 4, 4, 4, 4, 4, 14),
    "J": (7, 2, 2, 2, 18, 18, 12),
    "K": (17, 18, 20, 24, 20, 18, 17),
    "L": (16, 16, 16, 16, 16, 16, 31),
    "M": (17, 27, 21, 21, 17, 17, 17),
    "N": (17, 25, 25, 21, 19, 19, 17),
    "O": (14, 17, 17, 17, 17, 17, 14),
    "P": (30, 17, 17, 30, 16, 16, 16),
    "Q": (14, 17, 17, 17, 21, 18, 13),
    "R": (30, 17, 17, 30, 20, 18, 17),
    "S": (15, 16, 16, 14, 1, 1, 30),
    "T": (31, 4, 4, 4, 4, 4, 4),
    "U": (17, 17, 17, 17, 17, 17, 14),
    "V": (17, 17, 17, 17, 17, 10, 4),
    "W": (17, 17, 17, 21, 21, 27, 17),
    "X": (17, 17, 10, 4, 10, 17, 17),
    "Y": (17, 17, 10, 4, 4, 4, 4),
    "Z": (31, 1, 2, 4, 8, 16, 31),
    "0": (14, 17, 19, 21, 25, 17, 14),
    "1": (4, 12, 4, 4, 4, 4, 14),
    "2": (14, 17, 1, 2, 4, 8, 31),
    "3": (30, 1, 1, 14, 1, 1, 30),
    "4": (2, 6, 10, 18, 31, 2, 2),
    "5": (31, 16, 16, 30, 1, 1, 30),
    "6": (14, 16, 16, 30, 17, 17, 14),
    "7": (31, 1, 2, 4, 8, 8, 8),
    "8": (14, 17, 17, 14, 17, 17, 14),
    "9": (14, 17, 17, 15, 1, 1, 14),
}

PIXEL = 100
COLUMN_COUNT = 5
ADVANCE = 600


def draw(rows):
    """Turn the seven mask rows into clockwise, square glyph outlines."""
    pen = TTGlyphPen(None)
    for row, bits in enumerate(rows):
        for column in range(COLUMN_COUNT):
            if not bits & (1 << (COLUMN_COUNT - 1 - column)):
                continue
            x = column * PIXEL
            y = (len(rows) - row - 1) * PIXEL
            pen.moveTo((x, y))
            pen.lineTo((x, y + PIXEL))
            pen.lineTo((x + PIXEL, y + PIXEL))
            pen.lineTo((x + PIXEL, y))
            pen.closePath()
    return pen.glyph()


def build_font():
    """Pack the glyphs and map lowercase HUD labels to the uppercase plates."""
    font = FontBuilder(1000, isTTF=True)
    font.setupGlyphOrder([".notdef", "space", *GLYPHS])
    charset = {ord(" "): "space"}
    for character in GLYPHS:
        charset[ord(character)] = character
        charset[ord(character.lower())] = character
    font.setupCharacterMap(charset)
    font.setupGlyf({
        ".notdef": draw(()),
        "space": draw(()),
        **{character: draw(rows) for character, rows in GLYPHS.items()},
    })
    font.setupHorizontalMetrics({
        name: (ADVANCE, font.font["glyf"][name].xMin or 0)
        if name in GLYPHS else (ADVANCE, 0)
        for name in font.font.getGlyphOrder()
    })
    font.setupHorizontalHeader(ascent=800, descent=-100)
    font.setupNameTable({
        "familyName": "Flight Deck",
        "styleName": "Regular",
        "uniqueFontIdentifier": "SpaceInvader FlightDeck 1.0",
        "fullName": "Flight Deck Regular",
        "psName": "FlightDeck-Regular",
        "version": "Version 1.0",
    })
    font.setupOS2(
        sTypoAscender=800, sTypoDescender=-100, usWinAscent=800, usWinDescent=100
    )
    font.setupPost(isFixedPitch=1)
    # Fixed OpenType timestamp keeps rebuilding the font reproducible.
    font.font.recalcTimestamp = False
    font.font["head"].created = font.font["head"].modified = 3786912000
    font.save(Path(__file__).with_name("flight-deck.ttf"))


if __name__ == "__main__":
    build_font()
