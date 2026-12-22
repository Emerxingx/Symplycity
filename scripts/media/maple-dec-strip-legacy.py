# Builds the website derivative of the December Maple Meadows cover WITHOUT the legacy SymplyCity mark (SC-RAIL-DEC-LAYERS).
# Works on a COPY of the owner's layered print PDF (never the original). Page 1 content stream: the 42 pt seal (/Im1),
# the shadow form /Fm0 and the six wordmark text operations S, Y, MPL, Y, CIT, Y are removed; /Im0 (photo), the Maple
# Meadows title + shadow /Fm4, DECEMBER EDITION (shifted right 26 pt) and all credits are kept. Renders the 8.5x11 trim at 4x to a PNG.
#   python -I scripts/media/maple-dec-strip-legacy.py <copy-of-pdf> <out.png>
import re, sys, pypdf, pypdfium2 as pdfium
from pypdf.generic import DecodedStreamObject, NameObject

src, out = sys.argv[1], sys.argv[2]
r = pypdf.PdfReader(src); w = pypdf.PdfWriter(); w.append(r, pages=[0]); p = w.pages[0]
c = p.get_contents().get_data().decode('latin1')
c, a = re.subn(r'q\s*\n21 21 629\.008 809\.008 re\s*\nW n\s*\nq\s*\n/GS1 gs\s*\n0 TL/Fm0 Do\s*\nQ\n', 'q\nQ\n', c, count=1)
c, d = re.subn(r'q\n42\.0485564 0 0 42\.0485564 207\.9910889 738\.7220735 cm\n/Im1 Do\nQ\n', '', c, count=1)
# wordmark: BT..ET blocks whose only text is S, Y, MPL or CIT (lazy match must not cross an ET)
c, b = re.subn(r'BT\n(?:(?!ET)[^\n]*\n)*?\((?:S|Y|MPL|CIT)\)Tj\nET\n', 'BT\nET\n', c)
# DECEMBER EDITION (own Tm, 12 pt): move right 26 pt, x 459.7673 -> 486 (SC-RAIL-DEC-FINISH), so the centred lockup tagline cannot reach it
c, e = re.subn(r'(12 0 0 12 )459\.7673( 755\.6647 Tm\n\(DECEMBER EDITION\)Tj)', r'\g<1>486.0000\g<2>', c, count=1)
assert (a, d, b, e) == (1, 1, 6, 1), (a, d, b, e)
s = DecodedStreamObject(); s.set_data(c.encode('latin1'))
p[NameObject('/Contents')] = w._add_object(s)
w.write(out + '.pdf')
# trim box: x 23..648 pt, y 21..830 pt (8.5:11 inside the printer's bleed and marks)
page = pdfium.PdfDocument(out + '.pdf')[0]
page.render(scale=4, crop=(23, 21, 671.008 - 648, 851.008 - 830)).to_pil().save(out)
