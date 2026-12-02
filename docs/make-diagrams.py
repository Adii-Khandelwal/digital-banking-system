"""Draws the three design diagrams (system architecture, transfer state machine, data model) as SVG in light and dark,
plus docs/diagrams/index.html that shows them. Run: python3 docs/make-diagrams.py   (standard library only).
Layout follows the diagram-design skill: 4px grid, orthogonal connectors, labels on opaque masks, <= 9 nodes, 1-2 focal nodes.
Colours are the app's own tokens (frontend/app/globals.css) converted from OKLCH, so the diagrams match the product."""
import math, os
from html import escape

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "diagrams")
os.makedirs(OUT, exist_ok=True)


def oklch(l, c, h):
    a, b = c * math.cos(math.radians(h)), c * math.sin(math.radians(h))
    l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
    m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
    s_ = (l - 0.0894841775 * a - 1.2914855480 * b) ** 3
    rgb = [4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
           -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
           -0.0041960863 * l_ - 0.7034186147 * m_ + 1.7076147010 * s_]
    f = lambda x: 12.92 * x if x <= 0.0031308 else 1.055 * (max(x, 0) ** (1 / 2.4)) - 0.055
    return "#" + "".join("%02x" % round(min(1, max(0, f(x))) * 255) for x in rgb)


def lum(hexc):
    v = [int(hexc[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    v = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in v]
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]


def contrast(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


THEMES = {
    "light": dict(paper=oklch(.964, .011, 92), surface=oklch(.986, .007, 92), paper2=oklch(.934, .014, 92), ink=oklch(.24, .014, 85),
                  muted=oklch(.47, .016, 85), line=oklch(.58, .02, 92), link=oklch(.41, .072, 214), accent=oklch(.47, .09, 78),
                  tintrgb=(196, 154, 69), tint=.16),
    "dark": dict(paper=oklch(.175, .022, 205), surface=oklch(.21, .024, 205), paper2=oklch(.25, .026, 205), ink=oklch(.89, .018, 92),
                 muted=oklch(.71, .02, 150), line=oklch(.55, .03, 200), link=oklch(.80, .09, 205), accent=oklch(.80, .11, 85),
                 tintrgb=(205, 168, 80), tint=.14),
}
# Every colour used as text must clear 4.5:1 on the surfaces it sits on, in both themes.
for name, t in THEMES.items():
    for role in ("ink", "muted", "link", "accent"):
        for bg in ("paper", "surface", "paper2"):
            assert contrast(t[role], t[bg]) >= 4.5, (name, role, bg, contrast(t[role], t[bg]))

SANS = "'Geist', system-ui, -apple-system, 'Segoe UI', sans-serif"
SERIF = "'Instrument Serif', 'Iowan Old Style', Georgia, serif"
MONO = "'Geist Mono', ui-monospace, 'SF Mono', Menlo, monospace"


class Canvas:
    def __init__(self, slug, theme, w, h, title, desc):
        self.slug, self.t, self.w, self.h, self.title, self.desc = slug, THEMES[theme], w, h, title, desc
        self.zones, self.arrows, self.labels, self.nodes, self.misc = [], [], [], [], []

    # ----- primitives -----
    def text(self, x, y, s, size=9, weight=400, fam=MONO, fill=None, anchor="start", ls=None, italic=False):
        t = self.t
        st = f' letter-spacing="{ls}"' if ls else ""
        it = ' font-style="italic"' if italic else ""
        return (f'<text x="{x}" y="{y}" fill="{fill or t["ink"]}" font-size="{size}" font-weight="{weight}" '
                f'font-family="{fam}" text-anchor="{anchor}"{st}{it}>{escape(s)}</text>')

    def tint(self, a=None):
        r, g, b = self.t["tintrgb"]
        return f"rgba({r},{g},{b},{a or self.t['tint']})"

    def zone(self, x, y, w, h, label):
        t = self.t
        lw = len(label) * 5.5 + 12
        self.zones.append(
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="{t["ink"]}" fill-opacity="0.03" stroke="{t["ink"]}" stroke-opacity="0.18" stroke-width="0.8"/>'
            f'<rect x="{x + w / 2 - lw / 2}" y="{y + 4}" width="{lw}" height="12" rx="2" fill="{t["paper"]}"/>'
            + self.text(x + w / 2, y + 13, label, 7, 500, MONO, t["muted"], "middle", "0.14em"))

    def arrow(self, d, kind="muted", dashed=False, start=False, end=True, head="filled"):
        t, s = self.t, self.slug
        color = {"muted": t["muted"], "link": t["link"], "accent": t["accent"]}[kind]
        mk = "arrow-open" if head == "open" else {"muted": "arrow", "link": "arrow-link", "accent": "arrow-accent"}[kind]
        dash = ' stroke-dasharray="4,3"' if dashed else ""
        ms = f' marker-start="url(#{s}-{mk})"' if start else ""
        me = f' marker-end="url(#{s}-{mk})"' if end else ""
        self.arrows.append(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{1 if dashed else 1.2}"{dash}{ms}{me}/>')

    def label(self, x, y, s, anchor="middle"):
        """y is the text baseline. The mask is opaque and sits 6-10px clear of the stroke by how callers place it."""
        w = len(s) * 5.3 + 8
        x0 = {"middle": x - w / 2, "start": x - 4, "end": x - w + 4}[anchor]
        self.labels.append(f'<rect x="{x0:.1f}" y="{y - 9}" width="{w:.1f}" height="12" rx="2" fill="{self.t["paper"]}"/>'
                           + self.text(x, y, s, 8, 400, MONO, self.t["muted"], anchor, "0.06em"))

    def note(self, x, y, s, anchor="middle"):
        self.labels.append(self.text(x, y, s, 8, 400, MONO, self.t["muted"], anchor, "0.06em"))

    def node(self, x, y, w, h, tag, name, sub, kind="std", center=True, name_y=None, sub_y=None):
        t = self.t
        fill = {"std": t["surface"], "store": t["paper2"], "focal": self.tint(.14), "final": t["surface"]}[kind]
        stroke = t["accent"] if kind == "focal" else t["ink"]
        sw = 1.5 if kind == "focal" else 1.2
        out = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{t["paper"]}"/>',
               f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>']
        if kind == "final":
            out.append(f'<rect x="{x + 3}" y="{y + 3}" width="{w - 6}" height="{h - 6}" rx="4" fill="none" stroke="{t["ink"]}" stroke-opacity="0.45" stroke-width="0.8"/>')
        if tag:
            tw = len(tag) * 5.5 + 10
            out.append(f'<rect x="{x + 8}" y="{y + 8}" width="{tw}" height="12" rx="2" fill="none" stroke="{t["ink"]}" stroke-opacity="0.35" stroke-width="0.8"/>')
            out.append(self.text(x + 8 + tw / 2, y + 17, tag, 7, 500, MONO, t["muted"], "middle", "0.12em"))
        ax, an = (x + w / 2, "middle") if center else (x + 12, "start")
        out.append(self.text(ax, y + (name_y or 38), name, 12, 600, SANS, t["accent"] if kind == "focal" else t["ink"], an))
        if sub:
            out.append(self.text(ax, y + (sub_y or 52), sub, 9, 400, MONO, t["muted"], an))
        self.nodes.append("".join(out))

    def callout(self, x, y, lines):
        for i, s in enumerate(lines):
            self.misc.append(self.text(x, y + i * 20, s, 14, 400, SERIF, self.t["ink"], italic=True))

    def legend(self, items):
        t, y = self.t, self.h - 60
        self.misc.append(f'<line x1="32" y1="{y}" x2="{self.w - 32}" y2="{y}" stroke="{t["ink"]}" stroke-opacity="0.18" stroke-width="0.8"/>')
        x = 32
        for kind, label, *rest in items:
            cy = y + 30
            if kind == "line":
                color, dashed = rest
                dash = ' stroke-dasharray="4,3"' if dashed else ""
                self.misc.append(f'<line x1="{x}" y1="{cy}" x2="{x + 24}" y2="{cy}" stroke="{color}" stroke-width="1.2"{dash}/>')
                x += 32
            elif kind == "dot":
                self.misc.append(f'<circle cx="{x + 6}" cy="{cy}" r="5" fill="{t["ink"]}"/>')
                x += 20
            else:
                fill = {"std": t["surface"], "store": t["paper2"], "focal": self.tint(.14), "final": t["surface"]}[kind]
                stroke = t["accent"] if kind == "focal" else t["ink"]
                self.misc.append(f'<rect x="{x}" y="{cy - 7}" width="20" height="14" rx="3" fill="{fill}" stroke="{stroke}" stroke-width="1.2"/>')
                if kind == "final":
                    self.misc.append(f'<rect x="{x + 3}" y="{cy - 4}" width="14" height="8" rx="2" fill="none" stroke="{t["ink"]}" stroke-opacity="0.45" stroke-width="0.8"/>')
                x += 28
            self.misc.append(self.text(x, cy + 3, label, 8, 400, MONO, t["muted"], ls="0.06em"))
            x += len(label) * 5.3 + 28

    def render(self):
        t, s = self.t, self.slug
        mk = lambda name, color: (f'<marker id="{s}-{name}" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto-start-reverse">'
                                  f'<polygon points="0 0, 8 3, 0 6" fill="{color}"/></marker>')
        return (f'<svg viewBox="0 0 {self.w} {self.h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="{s}-title {s}-desc">'
                f'<title id="{s}-title">{escape(self.title)}</title><desc id="{s}-desc">{escape(self.desc)}</desc>'
                f'<defs><marker id="{s}-arrow-open" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto-start-reverse"><polyline points="0 0, 8 3, 0 6" fill="none" stroke="{t["muted"]}" stroke-width="1.2"/></marker>{mk("arrow", t["muted"])}{mk("arrow-link", t["link"])}{mk("arrow-accent", t["accent"])}</defs>'
                f'<rect width="100%" height="100%" fill="{t["paper"]}"/>'
                + "".join(self.zones + self.arrows + self.labels + self.nodes + self.misc) + "</svg>")


# ------------------------------------------------------------------ 0. one transfer, in time order
def sequence(theme, slug):
    c = Canvas(slug, theme, 960, 704, "How a transfer works",
               "You send money to the transaction service, which sets it aside and asks the fraud check. A clean check credits the receiver at once; an unusual transfer waits for a one-time code, then credits the receiver. A wrong code refunds the sender and blocks the account.")
    t = c.t
    X = {"you": 120, "txn": 360, "acc": 600, "fraud": 840}
    for x in X.values():
        c.zones.append(f'<line x1="{x}" y1="88" x2="{x}" y2="568" stroke="{t["ink"]}" stroke-opacity="0.30" stroke-width="1" stroke-dasharray="3,4"/>')
    # frame for the one branch: drawn before the messages so lines sit on top
    c.zones.append(f'<rect x="48" y="264" width="864" height="304" rx="4" fill="{t["ink"]}" fill-opacity="0.03" stroke="{t["ink"]}" stroke-opacity="0.22" stroke-width="1"/>'
                   f'<rect x="48" y="264" width="40" height="16" rx="2" fill="{t["paper"]}" stroke="{t["ink"]}" stroke-opacity="0.22" stroke-width="1"/>'
                   + c.text(68, 276, "ALT", 8, 500, MONO, t["muted"], "middle", "0.12em")
                   + f'<line x1="56" y1="392" x2="904" y2="392" stroke="{t["ink"]}" stroke-opacity="0.20" stroke-width="1" stroke-dasharray="4,3"/>')
    c.misc.append(c.text(136, 300, "[looks normal]", 8, 400, MONO, t["muted"], ls="0.04em"))
    c.misc.append(c.text(136, 416, "[looks unusual]", 8, 400, MONO, t["muted"], ls="0.04em"))

    def msg(y, a, b, text, kind="call", lx=None):
        x1, x2 = X[a], X[b]
        if kind == "call":
            c.arrow(f"M{x1},{y} H{x2}", "link")
        elif kind == "return":
            c.arrow(f"M{x1},{y} H{x2}", "muted", dashed=True)
        elif kind == "event":
            c.arrow(f"M{x1},{y} H{x2}", "muted", dashed=True, head="open")
        else:
            c.arrow(f"M{x1},{y} H{x2}", "accent")
        c.note(lx if lx is not None else (x1 + x2) / 2, y - 8, text)

    msg(136, "you", "txn", "SEND 500")
    msg(168, "txn", "acc", "TAKE 500")
    msg(200, "txn", "you", "PROCESSING", "return")
    msg(232, "txn", "fraud", "CHECK", "event", lx=720)
    msg(332, "fraud", "txn", "CLEAN", "event", lx=720)
    msg(364, "txn", "acc", "CREDIT ONCE", "credit")
    msg(448, "fraud", "txn", "NEEDS CODE", "event", lx=720)
    msg(480, "txn", "you", "ASK FOR CODE", "event")
    msg(512, "you", "txn", "ENTER CODE")
    msg(544, "txn", "acc", "CREDIT ONCE", "credit")

    c.node(56, 24, 128, 64, "USER", "You", "the sender")
    c.node(296, 24, 128, 64, "SERVICE", "Transaction", ":8082 · the saga", "focal")
    c.node(536, 24, 128, 64, "SERVICE", "Account", ":8081 · balances")
    c.node(776, 24, 128, 64, "SERVICE", "Fraud check", ":8085 · 3 rules")
    c.callout(48, 604, ["A wrong code refunds the sender and blocks the account."])
    c.legend([("line", "Call", t["link"], False), ("line", "Reply", t["muted"], True), ("line", "Event (hollow head)", t["muted"], True), ("line", "Receiver credited", t["accent"], False)])
    return c.render()


# ------------------------------------------------------------------ 1. system architecture
def architecture(theme, slug):
    c = Canvas(slug, theme, 960, 560, "Passbook system architecture",
               "A Next.js app calls an API gateway, which routes to account, transaction and payment services; the services and the fraud and notification services exchange events through Kafka, and each service owns its own MySQL schema.")
    t = c.t
    c.zone(376, 32, 192, 312, "SPRING SERVICES")
    c.arrow("M160,192 H208", "link")
    c.arrow("M336,176 H356 Q364,176 364,168 V104 Q364,96 372,96 H392", "link")
    c.arrow("M336,192 H392", "link")
    c.arrow("M336,208 H356 Q364,208 364,216 V280 Q364,288 372,288 H392", "link")
    c.arrow("M632,96 H552", "muted", dashed=True)                       # Kafka -> account
    c.arrow("M552,192 H632", "muted", dashed=True, start=True)           # transaction <-> Kafka
    c.arrow("M552,288 H632", "muted", dashed=True)                       # payment -> Kafka
    c.arrow("M736,136 H800", "muted", dashed=True, start=True)           # Kafka <-> fraud
    c.arrow("M736,248 H800", "muted", dashed=True)                       # Kafka -> notification
    c.arrow("M472,344 V384", "muted")
    c.label(184, 182, "/api/*")
    c.label(482, 368, "OWN SCHEMA", "start")
    c.node(32, 160, 128, 64, "UI", "Next.js app", ":3000 · browser")
    c.node(208, 160, 128, 64, "EDGE", "API gateway", ":8080 · rate limit")
    c.node(392, 64, 160, 64, "SERVICE", "Account", ":8081 · balances")
    c.node(392, 160, 160, 64, "SERVICE", "Transaction", ":8082 · the saga")
    c.node(392, 256, 160, 64, "SERVICE", "Payment", ":8083 · Razorpay")
    c.node(632, 64, 104, 256, "BUS", "Kafka", "saga events", "focal", name_y=132, sub_y=148)
    c.node(800, 104, 128, 64, "SERVICE", "Fraud check", ":8085 · 3 rules")
    c.node(800, 216, 128, 64, "SERVICE", "Notification", ":8084 · alerts")
    c.node(376, 384, 192, 64, "DATA", "MySQL · Redis", "one database per service", "store")
    c.callout(32, 372, ["Money moves by events:", "set aside, check, then", "complete or refund."])
    c.legend([("line", "HTTP request", t["link"], False), ("line", "Kafka event", t["muted"], True),
              ("focal", "Event backbone"), ("store", "Data store")])
    return c.render()


# ------------------------------------------------------------------ 2. transfer state machine
def states(theme, slug):
    c = Canvas(slug, theme, 960, 576, "Transfer lifecycle",
               "A transfer starts PROCESSING with the money held, then is completed after a clean check, held for a one-time code, or flagged and refunded when the check never answers, the code is wrong, or the code expires.")
    t = c.t
    c.misc.append(f'<circle cx="56" cy="196" r="6" fill="{t["ink"]}"/>')
    c.arrow("M62,196 H96", "muted")
    c.arrow("M264,196 H392", "muted")                                                  # PROCESSING -> PENDING_VERIFICATION
    c.arrow("M568,196 H744", "muted")                                                  # PENDING_VERIFICATION -> COMPLETED
    c.arrow("M180,160 V104 Q180,96 188,96 H812 Q820,96 820,104 V160", "accent")        # clean check, straight to COMPLETED
    c.arrow("M448,232 V392", "muted")                                                  # wrong code
    c.arrow("M512,232 V392", "muted")                                                  # code expired
    c.arrow("M180,232 V420 Q180,428 188,428 H392", "muted")                            # no answer
    c.label(328, 186, "UNUSUAL")
    c.label(656, 186, "RIGHT CODE")
    c.label(500, 88, "CLEAN CHECK")
    c.label(438, 316, "WRONG CODE", "end")
    c.label(522, 316, "NO CODE 6 MIN", "start")
    c.label(190, 330, "NO ANSWER 90S", "start")
    c.node(96, 160, 168, 72, "START", "PROCESSING", "money set aside", center=True, name_y=44, sub_y=58)
    c.node(392, 160, 176, 72, "WAIT", "PENDING_VERIFICATION", "one-time code issued", "focal", name_y=44, sub_y=58)
    c.node(744, 160, 152, 72, "FINAL", "COMPLETED", "receiver credited once", "final", name_y=44, sub_y=58)
    c.node(392, 392, 176, 72, "FINAL", "FLAGGED", "sender refunded once", "final", name_y=44, sub_y=58)
    c.callout(624, 420, ["A wrong code also blocks", "the account."])
    c.callout(624, 472, ["Every move is one guarded UPDATE,", "so only one caller can win."])
    c.legend([("dot", "Start"), ("std", "State"), ("focal", "Held for a code"), ("final", "Final state")])
    return c.render()


# ------------------------------------------------------------------ 3. data model
def entity(c, x, y, w, name, fields, kind="std"):
    t = c.t
    h = 56 + 14 * len(fields) - 4 + 12
    h += (-h) % 4
    fill = c.tint(.14) if kind == "focal" else t["surface"]
    stroke = t["accent"] if kind == "focal" else t["ink"]
    out = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{t["paper"]}"/>',
           f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{fill}" stroke="{stroke}" stroke-width="{1.5 if kind == "focal" else 1.2}"/>',
           f'<rect x="{x + 8}" y="{y + 8}" width="{5 * 5.5 + 10}" height="12" rx="2" fill="none" stroke="{t["ink"]}" stroke-opacity="0.35" stroke-width="0.8"/>',
           c.text(x + 8 + (5 * 5.5 + 10) / 2, y + 17, "TABLE", 7, 500, MONO, t["muted"], "middle", "0.12em"),
           c.text(x + 12, y + 36, name, 12, 600, SANS, t["accent"] if kind == "focal" else t["ink"]),
           f'<line x1="{x}" y1="{y + 44}" x2="{x + w}" y2="{y + 44}" stroke="{t["ink"]}" stroke-opacity="0.18" stroke-width="0.8"/>']
    for i, (mark, fname, typ) in enumerate(fields):
        by = y + 60 + i * 14
        if mark:
            out.append(c.text(x + 12, by, mark, 9, 600, MONO, t["accent"]))
        out.append(c.text(x + 24, by, fname, 9, 400, MONO, t["ink"]))
        out.append(c.text(x + w - 12, by, typ, 8, 400, MONO, t["muted"], "end"))
    c.nodes.append("".join(out))
    return h


def datamodel(theme, slug):
    c = Canvas(slug, theme, 960, 520, "Passbook data model",
               "Three databases, one per service. Account and ProcessedEvent live in the account database, Transaction in the transaction database and Payment in the payment database; transactions and payments point at an account by its number, not by a foreign key.")
    t = c.t
    c.zone(32, 32, 240, 260, "TRANSACTION_DB")
    c.zone(360, 32, 240, 372, "ACCOUNT_DB")
    c.zone(688, 32, 240, 260, "PAYMENT_DB")
    # relationships first so the boxes sit on top of the line ends
    c.arrow("M256,132 H376", "muted", dashed=True, end=False)
    c.arrow("M256,148 H376", "muted", dashed=True, end=False)
    c.arrow("M704,160 H584", "muted", dashed=True, end=False)
    c.arrow("M480,276 V324", "muted", end=False)
    c.label(316, 122, "SENDER")
    c.label(316, 164, "RECEIVER")
    c.label(644, 150, "TOP-UP")
    c.label(490, 304, "DEDUP KEY", "start")
    for x, y, s, anc in ((264, 128, "N", "start"), (368, 128, "1", "end"), (264, 144, "N", "start"), (368, 144, "1", "end"),
                         (696, 156, "N", "end"), (592, 156, "1", "start"), (474, 292, "1", "end"), (474, 320, "N", "end")):
        c.misc.append(c.text(x, y, s, 8, 600, MONO, t["accent"], anc))
    entity(c, 48, 64, 208, "transactions", [("#", "id", "text"), ("→", "senderAccountNumber", "text"), ("→", "receiverAccountNumber", "text"),
                                            ("", "amount", "decimal"), ("", "type", "enum"), ("", "status", "enum"), ("", "description", "text"),
                                            ("", "failureReason", "text"), ("", "referenceNumber", "text"), ("", "createdAt", "datetime"), ("", "completedAt", "datetime")])
    entity(c, 376, 64, 208, "accounts", [("#", "id", "text"), ("", "accountNumber", "unique"), ("", "accountHolderName", "text"), ("", "email", "text"),
                                         ("", "phone", "text"), ("", "accountType", "enum"), ("", "status", "enum"), ("", "balance", "decimal"),
                                         ("", "dailyInterestLimit", "decimal"), ("", "createdAt", "datetime"), ("", "updatedAt", "datetime")], "focal")
    entity(c, 704, 64, 208, "payments", [("#", "id", "text"), ("", "razorpayOrderId", "text"), ("", "razorpayPaymentId", "text"), ("→", "accountNumber", "text"),
                                         ("", "amount", "decimal"), ("", "currency", "text"), ("", "status", "enum"), ("", "description", "text"),
                                         ("", "failureReason", "text"), ("", "createdAt", "datetime"), ("", "updatedAt", "datetime")])
    entity(c, 376, 324, 208, "processed_events", [("#", "eventId", "text")])
    c.callout(32, 332, ["No foreign keys across databases.", "A service points at an account", "by its number and follows it", "through events."])
    c.callout(624, 332, ["Each credit's event id is saved here,", "so a retry cannot pay twice."])
    c.legend([("std", "Table"), ("focal", "Aggregate root"), ("line", "Same database", t["muted"], False), ("line", "By account number only", t["muted"], True)])
    return c.render()


DIAGRAMS = [
    ("architecture", "System design", "How the pieces fit together", architecture, "The browser talks to a gateway. Money moves through Kafka events between services that each own their data."),
    ("transfer-sequence", "System design", "How a transfer works", sequence, "One transfer in time order: the money is set aside first, then checked, then credited once. A wrong code refunds it."),
    ("transfer-states", "Low-level design", "The life of one transfer", states, "Four states, seven transitions. Each move is a single guarded UPDATE, so a retry or a late result cannot win twice."),
    ("data-model", "Low-level design", "The data model", datamodel, "Three databases, one per service. Services share no tables and no foreign keys."),
]

page = []
for slug, eyebrow, heading, fn, blurb in DIAGRAMS:
    for theme in ("light", "dark"):
        svg = fn(theme, f"{slug}-{theme}")
        with open(os.path.join(OUT, f"{slug}-{theme}.svg"), "w") as f:
            f.write('<?xml version="1.0" encoding="UTF-8"?>\n' + svg + "\n")
    page.append(f'<section><p class="eyebrow">{eyebrow}</p><h2>{heading}</h2><p class="blurb">{blurb}</p>'
                f'<div class="diagram-container"><div class="light">{fn("light", f"{slug}-page-light")}</div>'
                f'<div class="dark">{fn("dark", f"{slug}-page-dark")}</div></div></section>')

L, D = THEMES["light"], THEMES["dark"]
html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Passbook design diagrams</title>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500;600&display=swap" rel="stylesheet">
<style>
*, *::before, *::after {{ box-sizing: border-box; margin: 0; padding: 0; }}
:root {{ --paper: {L['paper']}; --ink: {L['ink']}; --muted: {L['muted']}; }}
@media (prefers-color-scheme: dark) {{ :root {{ --paper: {D['paper']}; --ink: {D['ink']}; --muted: {D['muted']}; }} }}
body {{ font-family: {SANS}; background: var(--paper); color: var(--ink); padding: 3rem 2rem; }}
main {{ max-width: 1000px; margin: 0 auto; display: grid; grid-template-columns: minmax(0, 1fr); gap: 4rem; }}
header p {{ color: var(--muted); max-width: 40em; line-height: 1.5; margin-top: .5rem; }}
h1 {{ font-family: {SERIF}; font-weight: 400; font-size: 2.25rem; letter-spacing: -0.02em; }}
h2 {{ font-family: {SERIF}; font-weight: 400; font-size: 1.75rem; letter-spacing: -0.02em; margin-bottom: .25rem; }}
.eyebrow {{ font-family: {MONO}; font-size: .66rem; font-weight: 500; letter-spacing: .18em; text-transform: uppercase; color: var(--muted); margin-bottom: .5rem; }}
.blurb {{ color: var(--muted); margin-bottom: 1.25rem; max-width: 44em; line-height: 1.5; }}
.diagram-container {{ width: 100%; overflow-x: auto; }}
svg {{ width: 100%; min-width: 960px; display: block; }}
.dark {{ display: none; }}
@media (prefers-color-scheme: dark) {{ .light {{ display: none; }} .dark {{ display: block; }} }}
@media print {{ .diagram-container {{ overflow-x: visible; }} svg {{ min-width: 0; }} }}
</style>
</head>
<body>
<main>
<header><p class="eyebrow">Passbook · Design</p><h1>How it is built</h1><p>The whole system, the life of one transfer, and the data behind it. Drawn from the code, in the app's own colours.</p></header>
{''.join(page)}
</main>
</body>
</html>
"""
with open(os.path.join(OUT, "index.html"), "w") as f:
    f.write(html)
print("wrote", sorted(os.listdir(OUT)))
