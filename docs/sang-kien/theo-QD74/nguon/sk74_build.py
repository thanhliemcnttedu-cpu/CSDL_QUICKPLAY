# -*- coding: utf-8 -*-
# Dựng hồ sơ sáng kiến Quickplay theo mẫu của trường và QĐ 74/2025 (Word + PDF), phông Times New Roman.
# Đánh dấu trong nội dung: **đậm**, [[chỗ cần điền – tô vàng]].
import os, re, io, html, sys
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_COLOR_INDEX
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT, TA_RIGHT
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Image, Table, TableStyle, PageBreak, KeepTogether
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily
from PIL import Image as PILImage

HERE = os.path.dirname(os.path.abspath(__file__))
ANNO = os.path.join(HERE, "cap", "out", "anno")
OUT = "D:/LAP_TRINH_WEB/CSDL_QUIZZI/docs/sang-kien/theo-QD74/"
os.makedirs(OUT, exist_ok=True)
F = "C:/Windows/Fonts/"
pdfmetrics.registerFont(TTFont("TNR", F + "times.ttf")); pdfmetrics.registerFont(TTFont("TNR-B", F + "timesbd.ttf"))
pdfmetrics.registerFont(TTFont("TNR-I", F + "timesi.ttf")); pdfmetrics.registerFont(TTFont("TNR-BI", F + "timesbi.ttf"))
registerFontFamily("TNR", normal="TNR", bold="TNR-B", italic="TNR-I", boldItalic="TNR-BI")

TOKEN = re.compile(r"(\*\*.+?\*\*|\[\[.+?\]\])")
def parts(t):
    """Tách chuỗi thành các đoạn (chữ, đậm?, vàng?)."""
    out = []
    for p in TOKEN.split(t):
        if not p: continue
        if p.startswith("**"): out += [(q, True, y) for q, _, y in parts(p[2:-2])] if "[[" in p else [(p[2:-2], True, False)]
        elif p.startswith("[["): out.append((p[2:-2], False, True))
        else: out.append((p, False, False))
    return out
def rl(t, bold=False, italic=False):
    s = ""
    for txt, b, y in parts(t):
        e = html.escape(txt)
        if y: e = '<font backColor="#FFF200">%s</font>' % e
        if b or bold: e = "<b>%s</b>" % e
        s += e
    return "<i>%s</i>" % s if italic else s

class Doc:
    """Mô hình khối chung, xuất ra cả docx và pdf."""
    def __init__(self, size=13): self.b = []; self.size = size; self.fig = 0
    def add(self, *x): self.b.append(x)
    def center(self, t, bold=True, size=None, italic=False, after=0): self.add("p", t, dict(align="c", bold=bold, size=size, italic=italic, after=after))
    def right(self, t, italic=True): self.add("p", t, dict(align="r", italic=italic, after=6))
    def p(self, t, indent=True, after=4, italic=False, bold=False): self.add("p", t, dict(align="j", indent=indent, after=after, italic=italic, bold=bold))
    def h(self, t, lvl=1): self.add("p", t, dict(align="l", bold=True, after=3, before=8 if lvl == 1 else 5, size=self.size if lvl > 0 else self.size + 1, italic=(lvl == 3)))
    def bl(self, items):
        for i in items: self.add("p", "- " + i, dict(align="j", indent=True, after=2))
    def tbl(self, rows, widths=None, size=None, head=True): self.add("t", rows, widths, size or self.size - 1.5, head)
    def img(self, name, cap, w=14.5): self.fig += 1; self.add("i", name, "Hình %d. %s" % (self.fig, cap), w)
    def two(self, left, right): self.add("2", left, right)
    def sp(self, h=8): self.add("s", h)
    def brk(self): self.add("br")

    # ---------- DOCX ----------
    def docx(self, path):
        d = Document(); st = d.styles["Normal"]; st.font.name = "Times New Roman"; st.font.size = Pt(self.size)
        st.element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman"); st.paragraph_format.line_spacing = 1.15; st.paragraph_format.space_after = Pt(0)
        for s in d.sections: s.page_width = Cm(21); s.page_height = Cm(29.7); s.left_margin = Cm(3); s.right_margin = Cm(2); s.top_margin = Cm(2); s.bottom_margin = Cm(2)
        def runs(par, t, o, size=None):
            for txt, b, y in parts(t):
                r = par.add_run(txt); r.bold = bool(b or o.get("bold")); r.italic = bool(o.get("italic"))
                r.font.size = Pt(size or o.get("size") or self.size); r.font.name = "Times New Roman"
                if y: r.font.highlight_color = WD_COLOR_INDEX.YELLOW
        def para(container, t, o, size=None):
            par = container.add_paragraph(); pf = par.paragraph_format
            par.alignment = {"c": WD_ALIGN_PARAGRAPH.CENTER, "r": WD_ALIGN_PARAGRAPH.RIGHT, "j": WD_ALIGN_PARAGRAPH.JUSTIFY, "l": WD_ALIGN_PARAGRAPH.LEFT}[o.get("align", "j")]
            if o.get("indent"): pf.first_line_indent = Cm(1)
            pf.space_after = Pt(o.get("after", 0)); pf.space_before = Pt(o.get("before", 0))
            for k, line in enumerate(t.split("\n")):
                if k: par.add_run().add_break()
                runs(par, line, o, size)
            return par
        def cell_fill(c, t, o, size):
            c.text = ""; first = True
            for line in t.split("\n"):
                par = c.paragraphs[0] if first else c.add_paragraph(); first = False
                par.alignment = {"c": WD_ALIGN_PARAGRAPH.CENTER, "l": WD_ALIGN_PARAGRAPH.LEFT}[o.get("align", "l")]
                runs(par, line, o, size)
        for b in self.b:
            k = b[0]
            if k == "p": para(d, b[1], b[2])
            elif k == "s": d.add_paragraph().paragraph_format.space_after = Pt(b[1] / 2)
            elif k == "br": d.add_page_break()
            elif k == "t":
                rows, widths, size, head = b[1], b[2], b[3], b[4]
                t = d.add_table(rows=len(rows), cols=len(rows[0])); t.style = "Table Grid"; t.alignment = WD_TABLE_ALIGNMENT.CENTER
                tot = 16.0
                for i, row in enumerate(rows):
                    for j, cellt in enumerate(row):
                        c = t.cell(i, j)
                        if widths: c.width = Cm(tot * widths[j])
                        cell_fill(c, cellt, dict(bold=(head and i == 0), align="c" if (head and i == 0) else "l"), size)
                d.add_paragraph().paragraph_format.space_after = Pt(2)
            elif k == "i":
                p_ = os.path.join(ANNO, b[1] + ".jpg"); w0, h0 = PILImage.open(p_).size
                w = b[3] if w0 > 600 else 5.5
                if w * h0 / w0 > 9.5: w = 9.5 * w0 / h0
                d.add_picture(p_, width=Cm(w)); d.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
                para(d, b[2], dict(align="c", italic=True, size=self.size - 1, after=6))
            elif k == "2":
                t = d.add_table(rows=1, cols=2); t.alignment = WD_TABLE_ALIGNMENT.CENTER
                for j, txt in enumerate((b[1], b[2])):
                    c = t.cell(0, j); c.text = ""; first = True
                    for line in txt.split("\n"):
                        par = c.paragraphs[0] if first else c.add_paragraph(); first = False
                        par.alignment = WD_ALIGN_PARAGRAPH.CENTER; runs(par, line, {}, self.size - 0.5)
        d.save(path)

    # ---------- PDF ----------
    def pdf(self, path, title):
        S = self.size
        def style(o, size=None):
            sz = size or o.get("size") or S
            return ParagraphStyle("x", fontName="TNR", fontSize=sz, leading=sz * 1.32, alignment={"c": TA_CENTER, "r": TA_RIGHT, "j": TA_JUSTIFY, "l": TA_LEFT}[o.get("align", "j")],
                                  firstLineIndent=(1 * cm if o.get("indent") else 0), spaceAfter=o.get("after", 0), spaceBefore=o.get("before", 0))
        st = []
        for b in self.b:
            k = b[0]
            if k == "p": st.append(Paragraph(rl(b[1], b[2].get("bold"), b[2].get("italic")).replace("\n", "<br/>"), style(b[2])))
            elif k == "s": st.append(Spacer(1, b[1]))
            elif k == "br": st.append(PageBreak())
            elif k == "t":
                rows, widths, size, head = b[1], b[2], b[3], b[4]; n = len(rows[0]); tot = 16.0 * cm
                cw = [tot * x for x in widths] if widths else [tot / n] * n
                data = [[Paragraph(rl(c, bold=(head and i == 0)).replace("\n", "<br/>"), style(dict(align="c" if (head and i == 0) else "l"), size)) for c in r] for i, r in enumerate(rows)]
                t = Table(data, colWidths=cw, repeatRows=1 if head else 0)
                t.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), 0.6, "#000000"), ("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 4), ("RIGHTPADDING", (0, 0), (-1, -1), 4)]))
                st += [t, Spacer(1, 6)]
            elif k == "i":
                p_ = os.path.join(ANNO, b[1] + ".jpg"); im = PILImage.open(p_); w0, h0 = im.size
                if w0 > 1150: im = im.resize((1150, int(h0 * 1150 / w0)), PILImage.LANCZOS)
                buf = io.BytesIO(); im.convert("RGB").save(buf, "JPEG", quality=78); buf.seek(0)
                w = (b[3] if w0 > 600 else 5.5) * cm; h = w * h0 / w0
                if h > 9.5 * cm: h = 9.5 * cm; w = h * w0 / h0
                st.append(KeepTogether([Image(buf, width=w, height=h), Paragraph(rl(b[2], italic=True), style(dict(align="c", after=6), S - 1))]))
            elif k == "2":
                cs = style(dict(align="c"), S - 0.5)
                t = Table([[Paragraph(rl(b[1]).replace("\n", "<br/>"), cs), Paragraph(rl(b[2]).replace("\n", "<br/>"), cs)]], colWidths=[8 * cm, 8 * cm])
                t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP")])); st.append(t)
        SimpleDocTemplate(path, pagesize=A4, leftMargin=3 * cm, rightMargin=2 * cm, topMargin=2 * cm, bottomMargin=2 * cm, title=title, author="Nguyễn Thanh Liêm").build(st)

if __name__ == "__main__":
    sys.path.insert(0, HERE)
    import sk74_content as C, fitz
    for fname, title, fn in C.FILES:
        d = Doc(); fn(d)
        d.docx(OUT + fname + ".docx"); d.pdf(OUT + fname + ".pdf", title)
        pdf = fitz.open(OUT + fname + ".pdf")
        blanks = sum(len(re.findall(r"\[\[", x[1])) for x in d.b if x[0] == "p") + sum(c.count("[[") for x in d.b if x[0] == "t" for r in x[1] for c in r)
        print(("%s | %d trang | %d hình | %d chỗ tô vàng" % (fname, pdf.page_count, d.fig, blanks)).encode("utf-8", "replace").decode("utf-8"))
